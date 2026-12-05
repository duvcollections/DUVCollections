import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  let actor: string;
  try {
    actor = (await requireAdmin()).email;
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  const b = (await req.json().catch(() => ({}))) as { id?: number };
  const db = await getDb();
  await db?.prepare("UPDATE alerts SET resolved_at = datetime('now') WHERE id = ? AND resolved_at IS NULL").bind(Number(b.id)).run();
  console.log(`[alert] ${actor} resolved alert ${b.id}`);
  return NextResponse.json({ ok: true });
}
