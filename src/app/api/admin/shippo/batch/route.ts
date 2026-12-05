import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { getOrder, listOrders, markShipped } from "@/lib/orders-admin";
import { allProducts } from "@/lib/catalog";
import { buyLabel, getRates, suggestParcel, weightForOrder, ShippoError, type ShippoRate } from "@/lib/shippo";
import { sendShippedEmail, trackingUrl } from "@/lib/email";

/**
 * The morning batch.
 *
 *  rates: quote every paid, unshipped order and pre-select the cheapest rate.
 *  buy:   buy exactly the rates the admin confirmed, one order at a time,
 *         skipping any order that has gained tracking since. Labels are PNG
 *         so the print page can put every label and packing slip in one
 *         document.
 *
 * Nothing is bought without the explicit "buy" call, made from a click.
 */
export async function POST(req: NextRequest) {
  let actor: string;
  try {
    actor = (await requireAdmin()).email;
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  const b = (await req.json().catch(() => ({}))) as { action?: string; picks?: { id: string; rateId: string }[] };

  if (b.action === "rates") {
    const [orders, products] = await Promise.all([listOrders(100), allProducts()]);
    const waiting = orders.filter((o) => o.status === "paid" && !o.tracking).slice(0, 25);
    const out: { id: string; ref: string; name: string | null; city: string; weightOz: number; box: string; rates: ShippoRate[]; error?: string }[] = [];
    for (const o of waiting) {
      const weightOz = weightForOrder(o, products) ?? 8;
      const preset = suggestParcel(weightOz);
      try {
        const rates = await getRates(o, { ...preset.parcel, weightOz });
        out.push({ id: o.id, ref: o.ref, name: o.name, city: [o.address?.city, o.address?.state].filter(Boolean).join(", "), weightOz, box: preset.label, rates: rates.slice(0, 6) });
      } catch (err) {
        out.push({ id: o.id, ref: o.ref, name: o.name, city: [o.address?.city, o.address?.state].filter(Boolean).join(", "), weightOz, box: preset.label, rates: [], error: err instanceof ShippoError ? err.message : "No rates." });
      }
    }
    return NextResponse.json({ ok: true, orders: out });
  }

  if (b.action === "buy") {
    const picks = (b.picks ?? []).filter((p) => p.id && p.rateId).slice(0, 25);
    const results: { id: string; ref: string; ok: boolean; tracking?: string; amount?: number; error?: string; emailed?: boolean }[] = [];
    for (const p of picks) {
      const order = await getOrder(p.id);
      if (!order) {
        results.push({ id: p.id, ref: "?", ok: false, error: "Order not found." });
        continue;
      }
      if (order.tracking) {
        results.push({ id: order.id, ref: order.ref, ok: false, error: `Already has tracking ${order.tracking}.` });
        continue;
      }
      try {
        const label = await buyLabel(p.rateId, "PNG");
        const carrier = label.carrier || "USPS";
        console.log(`[shippo] batch: ${actor} bought ${carrier} ${label.tracking} for ${order.ref} ($${label.amount})`);
        await markShipped(order.id, carrier, label.tracking, label.labelUrl, label.amount);
        let emailed = false;
        if (order.email) {
          const sent = await sendShippedEmail({
            to: order.email,
            name: order.name,
            orderRef: order.ref,
            sessionId: order.id,
            carrier,
            tracking: label.tracking,
            trackingUrl: label.trackingUrl ?? trackingUrl(carrier, label.tracking),
            items: order.items.map((i) => ({ title: i.title, qty: i.qty })),
            total: order.total,
            nowMs: Date.now(),
          });
          emailed = sent.ok;
        }
        results.push({ id: order.id, ref: order.ref, ok: true, tracking: label.tracking, amount: label.amount, emailed });
      } catch (err) {
        const msg = err instanceof ShippoError ? err.message : "Couldn't buy this label.";
        console.error(`[shippo] batch buy for ${order.ref} failed:`, err);
        results.push({ id: order.id, ref: order.ref, ok: false, error: msg });
      }
    }
    return NextResponse.json({ ok: true, results });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
