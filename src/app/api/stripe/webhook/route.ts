import { queueCartFollowup } from "@/lib/cart-followups";
import { NextRequest, NextResponse } from "next/server";
import { stripeClient, cryptoProvider, secret } from "@/lib/stripe";
import { sendAbandonedCartEmail } from "@/lib/email";
import { claimCartReminder } from "@/lib/products-repo";
import { site } from "@/lib/site";
import { fulfil, parseSkus } from "@/lib/fulfil";
import { raiseAlert } from "@/lib/monitor";


/**
 * Stripe webhook.
 *
 * The signature check is the whole point of this file. Without it, anyone who
 * finds the URL could POST a fake "payment succeeded" event and have goods
 * shipped for free. We verify against the signing secret before trusting a
 * single field, and we read the RAW body — parsing it first would break the HMAC.
 */
export async function POST(req: NextRequest) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const raw = await req.text();

  let stripe, signingSecret;
  try {
    stripe = stripeClient(await secret("STRIPE_SECRET_KEY"));
    signingSecret = await secret("STRIPE_WEBHOOK_SECRET");
  } catch (err) {
    console.error("Webhook not configured:", (err as Error).message);
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      raw,
      signature,
      signingSecret,
      undefined,
      cryptoProvider(),
    );
  } catch (err) {
    // A failure here means the request did not come from Stripe. Reject it.
    console.error("Webhook signature verification failed:", (err as Error).message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object;
      // Only act on sessions that are actually paid. Delayed methods (bank
      // debits) complete unpaid and arrive later as async_payment_succeeded.
      if (s.payment_status !== "paid") {
        console.log(`[order] ${s.id} completed but unpaid (${s.payment_status}) — waiting for settlement`);
        break;
      }
      await fulfil(stripe, s.id);
      break;
    }

    case "checkout.session.async_payment_succeeded":
      console.log(`[order] async payment succeeded ${event.data.object.id}`);
      await fulfil(stripe, event.data.object.id);
      break;

    case "checkout.session.async_payment_failed":
      console.log(`[order] async payment FAILED ${event.data.object.id} — no stock taken, nothing to ship`);
      break;

    case "checkout.session.expired": {
      const s = event.data.object;
      const email = s.customer_details?.email;

      // No email means they never got far enough to give us one. There is
      // nobody to write to, and that is the end of it.
      if (!email) {
        console.log(`[cart] ${s.id} expired with no email — nothing to send`);
        break;
      }

      try {
        // Claim first. A redelivered event must not produce a second email.
        if (!(await claimCartReminder(s.id, email))) {
          console.log(`[cart] ${s.id} already reminded — skipping`);
          break;
        }

        const full = await stripe.checkout.sessions.retrieve(s.id, { expand: ["line_items"] });
        const items =
          full.line_items?.data.map((li) => ({
            title: li.description ?? "Item",
            qty: li.quantity ?? 1,
            amount: (li.amount_total ?? 0) / 100,
          })) ?? [];

        // An expired session with no line items is not worth an email.
        if (items.length === 0) {
          console.log(`[cart] ${s.id} expired with no items — skipping`);
          break;
        }

        // Carry the basket in the link. The cart lives in localStorage, so a
        // bare /cart link shows an empty basket to anyone who opens the email
        // on their phone after adding items on a laptop.
        const restore = parseSkus(s.metadata?.skus);
        const recoveryUrl =
          restore.length > 0
            ? `${site.url}/cart?restore=${encodeURIComponent(
                restore.map((l) => `${l.sku}x${l.qty}`).join(","),
              )}`
            : `${site.url}/cart`;

        const result = await sendAbandonedCartEmail({
          to: email,
          name: s.customer_details?.name ?? null,
          items,
          recoveryUrl,
        });
        if (!result.ok) console.error(`[cart] reminder failed: ${result.error}`);
        else {
          console.log(`[cart] reminder sent for ${s.id}`);
          // Queue the one follow-up, 24 hours after checkout began. The cron
          // route sends it only if they still haven't ordered.
          await queueCartFollowup({
            sessionId: s.id,
            email,
            name: s.customer_details?.name ?? null,
            restore: recoveryUrl,
            items,
            dueAt: (s.created ?? Math.floor(Date.now() / 1000)) + 24 * 3600,
          });
        }
      } catch (err) {
        // Same rule as everywhere else here: never let this reach the return
        // below as a non-2xx, or Stripe retries the event for days.
        console.error("[cart] abandoned-cart handling threw:", err);
      }
      break;
    }

    case "charge.refunded": {
      // Catches refunds issued straight from the Stripe dashboard, which never
      // touch our admin route. Without this the order keeps showing as needing
      // dispatch and keeps counting toward revenue — the status is derived from
      // the Checkout Session, and a refunded session still says "paid".
      const charge = event.data.object;
      console.log(
        `[order] refunded charge ${charge.id} · ${(charge.amount_refunded / 100).toFixed(2)} of ` +
          `${(charge.amount / 100).toFixed(2)}`,
      );

      try {
        const pi = typeof charge.payment_intent === "string"
          ? charge.payment_intent
          : charge.payment_intent?.id;
        if (!pi) {
          console.log("[order] refunded charge has no payment intent — cannot match a session");
          break;
        }

        // Find the Checkout Session behind this charge. There is no direct
        // lookup from charge to session, so we go via the PaymentIntent.
        const sessions = await stripe.checkout.sessions.list({ payment_intent: pi, limit: 1 });
        const session = sessions.data[0];
        if (!session) {
          console.log(`[order] no checkout session for ${pi} — nothing to stamp`);
          break;
        }

        await stripe.checkout.sessions.update(session.id, {
          metadata: {
            refunded_amount: String(charge.amount_refunded),
            refunded: charge.amount_refunded >= charge.amount ? "full" : "partial",
          },
        });
        console.log(`[order] stamped ${session.id.slice(-12).toUpperCase()} as refunded`);
      } catch (err) {
        // Never rethrow: a non-2xx makes Stripe retry this event for days.
        console.error("[order] could not stamp refund:", err);
      }
      break;
    }

    case "charge.dispute.created": {
      const d = event.data.object;
      console.log(`[order] DISPUTE opened ${d.id}`);
      try {
        await raiseAlert({
          key: `dispute:${d.id}`,
          severity: "urgent",
          title: `A customer disputed a $${(d.amount / 100).toFixed(2)} charge`,
          detail: `Reason: ${d.reason.replace(/_/g, " ")}. Evidence is due ${d.evidence_details?.due_by ? new Date(d.evidence_details.due_by * 1000).toDateString() : "soon"} — it's pre-filled in admin, just review and submit.`,
          link: "/admin/disputes",
        });
      } catch (err) {
        console.error("[order] dispute alert failed:", err);
      }
      break;
    }

    default:
      break;
  }

  // Always 200 on a verified event. A non-2xx makes Stripe retry for days.
  return NextResponse.json({ received: true });
}
