import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { getReturn, updateReturn, weCoverLabel } from "@/lib/returns";
import { getOrder } from "@/lib/orders-admin";
import { getProducts } from "@/lib/catalog";
import { getRates, buyLabel, suggestParcel, weightForOrder, ShippoError } from "@/lib/shippo";
import { sendReturnApprovedEmail, sendReturnRejectedEmail } from "@/lib/email";

/**
 * Approve (buys a prepaid return label and emails it), reject, or mark a
 * return received / refunded. Approving spends money on a label, so it only
 * happens from a staff click.
 */
export async function POST(req: NextRequest) {
  let actor: string;
  try {
    actor = (await requireAdmin()).email;
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  const b = (await req.json().catch(() => ({}))) as { id?: number; action?: string; note?: string };
  const r = await getReturn(Number(b.id));
  if (!r) return NextResponse.json({ error: "Return not found." }, { status: 404 });
  const note = String(b.note ?? "").trim().slice(0, 1000);

  if (b.action === "approve") {
    if (r.status !== "requested") return NextResponse.json({ error: "Only new requests can be approved." }, { status: 409 });
    const order = await getOrder(r.sessionId);
    if (!order) return NextResponse.json({ error: "Order not found in Stripe." }, { status: 404 });
    try {
      const weight = weightForOrder(order, await getProducts()) ?? 8;
      const rates = await getRates(order, { ...suggestParcel(weight).parcel, weightOz: weight }, true);
      const label = await buyLabel(rates[0].id);
      if (!label.labelUrl) throw new ShippoError("Label bought but no PDF link came back — check Shippo.");
      await updateReturn(r.id, { status: "approved", labelUrl: label.labelUrl, tracking: label.tracking, labelCost: label.amount, note });
      const sent = await sendReturnApprovedEmail({
        to: r.email,
        orderRef: r.orderRef,
        returnId: r.id,
        labelUrl: label.labelUrl,
        carrier: label.carrier,
        tracking: label.tracking,
        weCover: weCoverLabel(r.reason),
        labelCost: label.amount,
        note,
      });
      console.log(`[returns] ${actor} approved R-${r.id}; label ${label.carrier} ${label.tracking} $${label.amount}`);
      return NextResponse.json({ ok: true, emailed: sent.ok, message: sent.ok ? "Label bought and emailed." : `Label bought, but the email failed: ${sent.error}` });
    } catch (err) {
      const msg = err instanceof ShippoError ? err.message : "Couldn't buy the return label.";
      console.error(`[returns] approve R-${r.id} failed:`, err);
      return NextResponse.json({ error: msg }, { status: 502 });
    }
  }

  if (b.action === "reject") {
    if (r.status !== "requested") return NextResponse.json({ error: "Only new requests can be rejected." }, { status: 409 });
    if (note.length < 5) return NextResponse.json({ error: "Add a short note so the customer knows why." }, { status: 400 });
    await updateReturn(r.id, { status: "rejected", note });
    await sendReturnRejectedEmail({ to: r.email, orderRef: r.orderRef, returnId: r.id, note });
    console.log(`[returns] ${actor} rejected R-${r.id}`);
    return NextResponse.json({ ok: true });
  }

  if (b.action === "received" || b.action === "refunded") {
    await updateReturn(r.id, { status: b.action });
    console.log(`[returns] ${actor} marked R-${r.id} ${b.action}`);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
