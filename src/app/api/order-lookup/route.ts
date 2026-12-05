import { NextRequest, NextResponse } from "next/server";
import { findOrderForCustomer, toCustomerView } from "@/lib/orders-admin";
import { trackingUrl } from "@/lib/email";
import { trackShipment } from "@/lib/shippo";

/**
 * Guest order lookup.
 *
 * Requires BOTH the order reference and the email it was placed with. The
 * reference alone would let anyone who guessed one read a stranger's name,
 * address and phone number.
 *
 * The response is deliberately identical whether the reference is wrong, the
 * email is wrong, or the order doesn't exist — so this can't be used to work
 * out which references are real.
 */
export async function POST(req: NextRequest) {
  let body: { ref?: string; email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const ref = String(body.ref ?? "").trim();
  const email = String(body.email ?? "").trim();

  if (!ref || !email) {
    return NextResponse.json(
      { error: "Enter both your order reference and the email you used." },
      { status: 400 },
    );
  }

  const notFound = NextResponse.json({
    found: false,
    message:
      "We couldn't find an order with that reference and email. Check both against your " +
      "confirmation email — the reference is the 12 characters shown on the order page.",
  });

  let order;
  try {
    order = await findOrderForCustomer(ref, email);
  } catch (err) {
    console.error("[lookup] failed:", err);
    return NextResponse.json(
      { error: "We couldn't check that right now. Please try again shortly." },
      { status: 503 },
    );
  }

  if (!order) return notFound;

  // Live carrier status for shipped orders. Best effort: a slow or failed
  // carrier lookup never stops us answering with what we know.
  let live = null;
  if (order.carrier && order.tracking) {
    live = await Promise.race([
      trackShipment(order.carrier, order.tracking).catch(() => null),
      new Promise<null>((r) => setTimeout(() => r(null), 4000)),
    ]);
  }

  // Only what the buyer already knows. No phone, no internal ids.
  return NextResponse.json({ found: true, order: toCustomerView(order, trackingUrl), live });
}
