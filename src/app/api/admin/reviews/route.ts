import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { setReviewStatus } from "@/lib/reviews";

export async function POST(req: NextRequest) {
  let actor: string;
  try {
    actor = (await requireAdmin()).email;
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  const b = (await req.json().catch(() => ({}))) as { id?: number; status?: string };
  const id = Number(b.id);
  if (!Number.isInteger(id) || !["approved", "rejected", "pending"].includes(String(b.status))) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  await setReviewStatus(id, b.status as "approved" | "rejected" | "pending");
  console.log(`[reviews] ${actor} set review ${id} to ${b.status}`);
  return NextResponse.json({ ok: true });
}
