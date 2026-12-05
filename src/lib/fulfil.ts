import { stripeClient } from "@/lib/stripe";
import { sendConfirmationEmail, sendLowStockEmail, sendNewOrderEmail } from "@/lib/email";
import { applyStockForOrder, lowStockCrossings } from "@/lib/products-repo";
import { site } from "@/lib/site";
import { pushStockSafe } from "@/lib/ebay-sync";

/**
 * Turning a paid Checkout Session into an order: stock, shop notification,
 * customer receipt. Used by the Stripe webhook and by the nightly
 * reconciliation, which repairs any payment whose webhook never arrived.
 */
type StripeClient = ReturnType<typeof stripeClient>;

/**
 * Everything that happens once money has actually cleared: stock comes off,
 * the shop is told, the customer gets their receipt.
 *
 * Runs for instant payments (checkout.session.completed) and for delayed ones
 * (async_payment_succeeded). Stripe redelivers events, so the customer-facing
 * part is guarded by a `fulfilled` stamp on the session; stock has its own
 * guard in the stock_applied table.
 *
 * Never throws: a non-2xx makes Stripe retry the event for days.
 */
export async function fulfil(stripe: StripeClient, sessionId: string): Promise<"done" | "already" | "unpaid" | "error"> {
  let s;
  try {
    s = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["line_items", "shipping_cost.shipping_rate"],
    });
  } catch (err) {
    console.error(`[order] could not load ${sessionId}:`, err);
    return "error";
  }
  if (s.payment_status !== "paid") return "unpaid";

  const orderRef = s.id.slice(-12).toUpperCase();
  console.log(
    `[order] PAID ${s.id} · ${s.customer_details?.email ?? "no email"} · ` +
      `${((s.amount_total ?? 0) / 100).toFixed(2)} ${s.currency?.toUpperCase()} · ` +
      `items ${s.metadata?.skus ?? "?"}`,
  );

  // Stock first: it is the step that prevents overselling.
  try {
    const lines = parseSkus(s.metadata?.skus);
    if (lines.length > 0) {
      const moves = await applyStockForOrder(s.id, lines, "stripe-webhook");
      if (moves === null) {
        console.log(`[stock] ${s.id} already counted — retry ignored`);
      } else if (moves.length > 0) {
        console.log(`[stock] ${s.id}: ${moves.map((m) => `${m.sku} ${m.before}→${m.after}`).join(", ")}`);
        // Keep eBay in step so the same last unit can't sell twice.
        await pushStockSafe(moves.map((m) => m.sku));
        const low = await lowStockCrossings(moves);
        if (low.length > 0) {
          const sent = await sendLowStockEmail({ to: site.contact.admin, items: low, orderRef });
          if (!sent.ok) console.error(`[stock] low-stock email failed: ${sent.error}`);
        }
      }
    }
  } catch (err) {
    console.error("[stock] could not apply stock:", err);
  }

  if (s.metadata?.fulfilled === "1") {
    console.log(`[order] ${orderRef} already confirmed — redelivery ignored`);
    return "already";
  }

  // Record what the shopper actually chose at checkout, not the first option
  // we offered. Profit per order compares this with the label cost.
  const rate = typeof s.shipping_cost?.shipping_rate === "object" ? s.shipping_cost.shipping_rate : null;
  try {
    await stripe.checkout.sessions.update(s.id, {
      metadata: {
        fulfilled: "1",
        ship_charged: String(s.shipping_cost?.amount_subtotal ?? s.metadata?.ship_charged ?? ""),
        ship_service: rate?.metadata?.service ?? rate?.display_name ?? "",
      },
    });
  } catch (err) {
    console.error(`[order] could not stamp ${orderRef}:`, err);
  }

  const lineItems =
    s.line_items?.data.map((li) => ({
      title: li.description ?? "Item",
      qty: li.quantity ?? 1,
      amount: (li.amount_total ?? 0) / 100,
    })) ?? [];

  const addr = s.collected_information?.shipping_details?.address ?? s.customer_details?.address ?? null;
  const shipName = s.collected_information?.shipping_details?.name ?? s.customer_details?.name ?? null;
  const addressLines = addr
    ? [
        shipName,
        addr.line1,
        addr.line2,
        [addr.city, addr.state, addr.postal_code].filter(Boolean).join(", "),
        addr.country,
      ].filter((l): l is string => Boolean(l))
    : [];

  // The shop first: if only one email can get through, this one gets a parcel packed.
  try {
    const sent = await sendNewOrderEmail({
      to: site.contact.sales,
      orderRef,
      sessionId: s.id,
      customerName: shipName,
      customerEmail: s.customer_details?.email ?? null,
      items: lineItems,
      total: (s.amount_total ?? 0) / 100,
      addressLines,
    });
    if (!sent.ok) console.error(`[order] sales notification failed: ${sent.error}`);
  } catch (err) {
    console.error("[order] sales notification threw:", err);
  }

  if (s.customer_details?.email) {
    try {
      const result = await sendConfirmationEmail({
        to: s.customer_details.email,
        name: s.customer_details.name ?? null,
        orderRef,
        sessionId: s.id,
        items: lineItems,
        total: (s.amount_total ?? 0) / 100,
        nowMs: Date.now(),
        breakdown: {
          subtotal: (s.amount_subtotal ?? 0) / 100,
          shipping: (s.total_details?.amount_shipping ?? 0) / 100,
          tax: (s.total_details?.amount_tax ?? 0) / 100,
        },
        addressLines,
      });
      if (!result.ok) console.error(`[order] confirmation email failed: ${result.error}`);
    } catch (err) {
      console.error("[order] confirmation email threw:", err);
    }
  }
  return "done";
}

/** `SKUx2,OTHERx1` → lines. Mirrors the format written at checkout. */
export function parseSkus(raw: string | undefined): { sku: string; qty: number }[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((part) => {
      const at = part.lastIndexOf("x");
      if (at < 1) return null;
      const qty = Number(part.slice(at + 1));
      if (!Number.isFinite(qty) || qty < 1) return null;
      return { sku: part.slice(0, at), qty: Math.floor(qty) };
    })
    .filter((l): l is { sku: string; qty: number } => l !== null);
}
