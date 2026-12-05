import { NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { pullEbayOrders, pushAll } from "@/lib/ebay-sync";

/** "Sync now": pull eBay sales first, then push our stock to every listing. */
export async function POST() {
  try {
    await requireAdmin();
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  try {
    const pulled = await pullEbayOrders();
    const pushed = await pushAll();
    return NextResponse.json({ ok: true, message: `Read ${pulled.orders} eBay orders (${pulled.applied} new), updated ${pushed} eBay listings.` });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
