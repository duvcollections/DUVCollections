import { NextRequest, NextResponse } from "next/server";
import { priceCart } from "@/lib/orders";
import { isZip, shippingOptions } from "@/lib/live-shipping";

/**
 * Live shipping options for the cart page.
 *
 * Takes SKUs, quantities and a ZIP — nothing else — and prices everything
 * server-side. The same function runs again at checkout, so what the shopper
 * sees here is what Stripe charges.
 */
export async function POST(req: NextRequest) {
  let body: { lines?: unknown; zip?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!isZip(body.zip)) {
    return NextResponse.json({ error: "Enter a 5-digit US ZIP code." }, { status: 400 });
  }
  const priced = await priceCart(body.lines);
  if ("error" in priced) return NextResponse.json({ error: priced.error }, { status: 400 });

  const quote = await shippingOptions(priced.weightOz, priced.subtotal, body.zip);
  return NextResponse.json(quote, { headers: { "Cache-Control": "no-store" } });
}
