import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/access";
import { importEbayFeedback } from "@/lib/ebay-sync";
import { approveAllEbay } from "@/lib/reviews";

/**
 * GET: preview what importing eBay feedback would do (changes nothing).
 * POST {}: import (new reviews wait for approval). POST {action:"approve-all"}:
 * publish every waiting eBay review.
 */
async function guard() {
  try {
    await requireAdmin();
    return null;
  } catch {
    return NextResponse.json({ error: "Not authorised" }, { status: 403 });
  }
}

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  try {
    return NextResponse.json(await importEbayFeedback(true));
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  const { action } = (await req.json().catch(() => ({}))) as { action?: string };
  try {
    if (action === "approve-all") return NextResponse.json({ ok: true, approved: await approveAllEbay() });
    return NextResponse.json({ ok: true, ...(await importEbayFeedback(false)) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
