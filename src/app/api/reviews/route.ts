import { NextRequest, NextResponse } from "next/server";
import { verifyOrderToken, nowMs } from "@/lib/order-token";
import { getOrder } from "@/lib/orders-admin";
import { addReview } from "@/lib/reviews";

/**
 * A verified-buyer review. The signed order link proves who is writing; the
 * order itself proves they bought this product. Reviews wait for approval.
 */
export async function POST(req: NextRequest) {
  let b: { t?: string; sku?: string; rating?: number; title?: string; body?: string; name?: string };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const sessionId = b.t ? await verifyOrderToken(String(b.t), nowMs()) : null;
  if (!sessionId) return NextResponse.json({ error: "This review link has expired. Use the link in your latest order email." }, { status: 403 });
  const order = await getOrder(sessionId).catch(() => null);
  if (!order || order.status === "unpaid") return NextResponse.json({ error: "We couldn't find that order." }, { status: 404 });

  const sku = String(b.sku ?? "").toUpperCase();
  if (!order.skus.some((l) => l.sku === sku)) {
    return NextResponse.json({ error: "That product isn't in this order." }, { status: 400 });
  }
  const rating = Math.round(Number(b.rating));
  if (!(rating >= 1 && rating <= 5)) return NextResponse.json({ error: "Choose 1 to 5 stars." }, { status: 400 });
  const title = String(b.title ?? "").trim().slice(0, 100);
  const body = String(b.body ?? "").trim();
  if (body.length < 10) return NextResponse.json({ error: "Tell us a little more — at least a sentence." }, { status: 400 });
  if (body.length > 3000) return NextResponse.json({ error: "That review is too long (3,000 characters max)." }, { status: 400 });
  const name = String(b.name ?? order.name ?? "").trim().slice(0, 60) || "Verified buyer";

  const res = await addReview({ sku, sessionId, email: order.email ?? "", name, rating, title, body });
  if (res === "duplicate") return NextResponse.json({ error: "You've already reviewed this product for this order." }, { status: 409 });
  console.log(`[reviews] ${rating}★ for ${sku} from order ${order.ref} — awaiting approval`);
  return NextResponse.json({ ok: true });
}
