import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/access";
import { baselineReport, takeBaseline } from "@/lib/ebay-sync";

/** GET: read-only comparison of site stock vs eBay. POST: take the baseline and switch sync on. */
export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Not authorised" }, { status: 403 });
  }
  try {
    const rows = await baselineReport();
    const active = rows.filter((r) => r.active);
    return NextResponse.json({
      linked: rows.length,
      live: active.length,
      notLive: rows.filter((r) => !r.active).map((r) => ({ sku: r.sku, title: r.title, itemId: r.itemId, site: r.site })),
      differ: active.filter((r) => r.site !== r.ebay),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

export async function POST() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Not authorised" }, { status: 403 });
  }
  try {
    return NextResponse.json({ ok: true, ...(await takeBaseline()) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
