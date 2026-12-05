import { NextRequest, NextResponse } from "next/server";
import { verifyOrderToken, nowMs } from "@/lib/order-token";
import { getOrder } from "@/lib/orders-admin";
import { createReturn, openReturnFor, RETURN_REASONS, type ReturnReason } from "@/lib/returns";
import { sendReturnNotice, sendReturnReceivedEmail } from "@/lib/email";
import { site } from "@/lib/site";

/** Delivery dates aren't known, so allow the return window plus transit time from shipping. */
const RETURN_DAYS_FROM_SHIP = site.policy.returnWindowDays + 10;

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; items?: { title: string; qty: number }[]; reason?: string; details?: string };
  const sessionId = b.t ? await verifyOrderToken(String(b.t), nowMs()) : null;
  if (!sessionId) return NextResponse.json({ error: "This link has expired. Open your order page again from your latest order email." }, { status: 403 });
  const order = await getOrder(sessionId).catch(() => null);
  if (!order || order.status !== "shipped" || !order.shippedAt) {
    return NextResponse.json({ error: "Returns can be started once your order has shipped." }, { status: 400 });
  }
  if (Date.now() - Date.parse(order.shippedAt) > RETURN_DAYS_FROM_SHIP * 86400_000) {
    return NextResponse.json({ error: `This order is past the ${site.policy.returnWindowDays}-day return window. Contact us and we'll see what we can do.` }, { status: 400 });
  }
  if (await openReturnFor(sessionId)) return NextResponse.json({ error: "There's already a return open for this order." }, { status: 409 });

  const reason = String(b.reason ?? "") as ReturnReason;
  if (!(reason in RETURN_REASONS)) return NextResponse.json({ error: "Choose a reason." }, { status: 400 });
  const items = (Array.isArray(b.items) ? b.items : [])
    .map((i) => ({ title: String(i.title), qty: Math.floor(Number(i.qty)) }))
    .filter((i) => i.qty > 0)
    .filter((i) => {
      const inOrder = order.items.find((x) => x.title === i.title);
      return inOrder && i.qty <= inOrder.qty;
    });
  if (items.length === 0) return NextResponse.json({ error: "Choose at least one item to return." }, { status: 400 });
  const details = String(b.details ?? "").trim().slice(0, 2000);
  if ((reason === "damaged" || reason === "wrong") && details.length < 5) {
    return NextResponse.json({ error: "Please describe what's wrong — a sentence is enough." }, { status: 400 });
  }

  const r = await createReturn({ sessionId, orderRef: order.ref, email: order.email ?? "", items, reason, details });
  const label = RETURN_REASONS[reason];
  await Promise.all([
    order.email ? sendReturnReceivedEmail({ to: order.email, orderRef: order.ref, returnId: r.id, items, reasonLabel: label }) : null,
    sendReturnNotice({ orderRef: order.ref, returnId: r.id, email: order.email ?? "", reasonLabel: label, details, items }),
  ]);
  console.log(`[returns] R-${r.id} requested for ${order.ref} (${reason})`);
  return NextResponse.json({ ok: true, id: r.id });
}
