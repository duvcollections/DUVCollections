import type Stripe from "stripe";
import { stripeClient, secret } from "@/lib/stripe";
import { getOrder, type Order } from "@/lib/orders-admin";
import { trackingUrl } from "@/lib/email";

/**
 * Chargebacks. For each dispute we find the order it belongs to and pre-fill
 * the evidence Stripe asks for (who, what, where it was shipped, tracking), so
 * answering one is a review-and-submit rather than an afternoon.
 */
export type DisputeView = {
  id: string;
  amount: number;
  reason: string;
  status: string;
  dueBy: number | null;
  created: number;
  order: Order | null;
  evidence: Stripe.DisputeUpdateParams.Evidence;
  submitted: boolean;
};

async function sessionForPaymentIntent(stripe: Stripe, pi: string): Promise<string | null> {
  const r = await stripe.checkout.sessions.list({ payment_intent: pi, limit: 1 });
  return r.data[0]?.id ?? null;
}

export async function listDisputes(): Promise<DisputeView[]> {
  const stripe = stripeClient(await secret("STRIPE_SECRET_KEY"));
  const res = await stripe.disputes.list({ limit: 30 });
  const out: DisputeView[] = [];
  for (const d of res.data) {
    const pi = typeof d.payment_intent === "string" ? d.payment_intent : d.payment_intent?.id;
    const sid = pi ? await sessionForPaymentIntent(stripe, pi) : null;
    const order = sid ? await getOrder(sid) : null;
    out.push({
      id: d.id,
      amount: d.amount / 100,
      reason: d.reason,
      status: d.status,
      dueBy: d.evidence_details?.due_by ?? null,
      created: d.created,
      order,
      evidence: evidenceFor(order),
      submitted: Boolean(d.evidence_details?.submission_count),
    });
  }
  return out;
}

export function evidenceFor(o: Order | null): Stripe.DisputeUpdateParams.Evidence {
  if (!o) return {};
  const a = o.address;
  const addr = a ? [a.line1, a.line2, `${a.city}, ${a.state} ${a.postal_code}`, a.country].filter(Boolean).join("\n") : undefined;
  return {
    customer_name: o.name ?? undefined,
    customer_email_address: o.email ?? undefined,
    billing_address: addr,
    shipping_address: addr,
    product_description: o.items.map((i) => `${i.qty} × ${i.title}`).join("\n"),
    shipping_carrier: o.carrier ?? undefined,
    shipping_tracking_number: o.tracking ?? undefined,
    shipping_date: o.shippedAt ? o.shippedAt.slice(0, 10) : undefined,
    uncategorized_text:
      `Order ${o.ref} placed ${new Date(o.created * 1000).toISOString().slice(0, 10)} at duvcollections.com and paid by the cardholder.` +
      (o.tracking && o.carrier ? ` Shipped via ${o.carrier}, tracking ${o.tracking}${trackingUrl(o.carrier, o.tracking) ? ` (${trackingUrl(o.carrier, o.tracking)})` : ""}.` : "") +
      " Our refund and returns policy is published at duvcollections.com/policies/returns.",
  };
}

export async function submitEvidence(id: string, evidence: Stripe.DisputeUpdateParams.Evidence): Promise<void> {
  const stripe = stripeClient(await secret("STRIPE_SECRET_KEY"));
  await stripe.disputes.update(id, { evidence, submit: true });
}
