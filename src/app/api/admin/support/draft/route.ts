import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { getThread } from "@/lib/support";
import { findOrderForCustomer } from "@/lib/orders-admin";
import { draft } from "@/lib/ai";
import { site, money } from "@/lib/site";

/**
 * Suggests a reply for staff to edit. Grounded in our actual policies and, when
 * the customer gave an order number, that order's real status — so the draft
 * states facts we hold rather than guesses. Staff always review before sending.
 */
export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  const b = (await req.json().catch(() => ({}))) as { id?: number; staffName?: string };
  const found = await getThread(Number(b.id));
  if (!found) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  const { thread, messages } = found;

  let orderFacts = "No order number was given.";
  if (thread.orderRef) {
    const o = await findOrderForCustomer(thread.orderRef, thread.email).catch(() => null);
    orderFacts = o
      ? `Order ${o.ref}: status ${o.status}; placed ${new Date(o.created * 1000).toDateString()}; items: ${o.items.map((i) => `${i.qty}× ${i.title}`).join(", ")}; total ${money(o.total)}` +
        (o.tracking ? `; shipped via ${o.carrier}, tracking ${o.tracking}` : "; not shipped yet") +
        (o.refundedAmount ? `; refunded ${money(o.refundedAmount)}` : "")
      : `The customer quoted order ${thread.orderRef}, but it doesn't match their email — ask them to double-check it.`;
  }

  const P = site.policy;
  const system = [
    `You draft customer-support email replies for ${site.name}, a family-run online store in Texas selling all kinds of products — DTF and heat transfer papers and printing materials, jewelry, sunglasses, a men's collection, gifts and more.`,
    "Write warmly, briefly and plainly, like a helpful person — no corporate filler, no exclamation overload. 2–6 short sentences unless more is truly needed.",
    "Only state facts given below. Never invent order details, tracking, prices, discounts, delivery dates or promises. If something needs checking, say we'll check and get back to them.",
    "Do not offer refunds, discounts or exceptions on your own; if the customer asks for one, say a team member will review it.",
    `Policies: free US shipping on orders $${P.freeShippingThreshold}+, live carrier rates below that; dispatch within ${P.handlingDays}; delivery usually ${P.deliveryEstimate}; returns within ${P.returnWindowDays} days of delivery, started from the order page — free return label if the item was damaged or wrong, otherwise the label cost comes off the refund; refunds go back to the original payment method.`,
    "Start with 'Hi <first name>,' and do NOT add a sign-off — the staff member's name is added automatically.",
    `Order facts: ${orderFacts}`,
  ].join("\n");
  const convo = messages
    .slice(-8)
    .map((m) => `${m.direction === "in" ? "CUSTOMER" : "US"}: ${m.body.slice(0, 2000)}`)
    .join("\n\n");
  try {
    const text = await draft(system, `Customer name: ${thread.name || "unknown"}\nSubject: ${thread.subject}\n\nConversation so far:\n${convo}\n\nDraft our next reply.`);
    if (!text) throw new Error("Empty draft.");
    return NextResponse.json({ ok: true, draft: text.replace(/^(subject|re):.*\n/i, "") });
  } catch (err) {
    console.error("[support] AI draft failed:", err);
    return NextResponse.json({ error: "Couldn't draft a reply right now. Write it yourself or try again." }, { status: 502 });
  }
}
