import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/access";
import { setStoreReviewHidden } from "@/lib/store-reviews";

/** POST { id, hidden } — hide or show one eBay store review on the site. */
export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Not authorised" }, { status: 403 });
  }
  const { id, hidden } = (await req.json().catch(() => ({}))) as { id?: string; hidden?: boolean };
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  await setStoreReviewHidden(id, Boolean(hidden));
  return NextResponse.json({ ok: true });
}
