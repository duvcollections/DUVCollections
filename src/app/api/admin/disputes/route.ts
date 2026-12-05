import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { requireAdmin, AccessError } from "@/lib/access";
import { submitEvidence } from "@/lib/disputes";

const FIELDS = [
  "customer_name", "customer_email_address", "billing_address", "shipping_address", "product_description",
  "shipping_carrier", "shipping_tracking_number", "shipping_date", "uncategorized_text",
] as const;

/** Submits the (reviewed, possibly edited) evidence to Stripe. Final: Stripe allows one submission. */
export async function POST(req: NextRequest) {
  let actor: string;
  try {
    actor = (await requireAdmin()).email;
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  const b = (await req.json().catch(() => ({}))) as { id?: string; evidence?: Record<string, string> };
  if (!b.id?.startsWith("dp_")) return NextResponse.json({ error: "Which dispute?" }, { status: 400 });
  const evidence: Stripe.DisputeUpdateParams.Evidence = {};
  for (const k of FIELDS) {
    const v = String(b.evidence?.[k] ?? "").trim();
    if (v) evidence[k] = v.slice(0, 20000);
  }
  try {
    await submitEvidence(b.id, evidence);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
  console.log(`[disputes] ${actor} submitted evidence for ${b.id}`);
  return NextResponse.json({ ok: true });
}
