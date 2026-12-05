import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { getDb } from "@/lib/db";
import { subscribers } from "@/lib/newsletter";
import { sendCampaignEmail } from "@/lib/email";

/**
 * Campaigns: save a draft, send a test to yourself, or send to every current
 * subscriber. A campaign can only be sent to the list once.
 */
export async function POST(req: NextRequest) {
  let actor: string;
  try {
    actor = (await requireAdmin()).email;
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  const db = await getDb();
  if (!db) return NextResponse.json({ error: "No database bound." }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { action?: string; id?: number; subject?: string; preheader?: string; body?: string };

  const subject = String(b.subject ?? "").trim().slice(0, 150);
  const preheader = String(b.preheader ?? "").trim().slice(0, 150);
  const body = String(b.body ?? "").trim().slice(0, 30000);
  let id = Number(b.id) || 0;

  if (b.action === "save" || b.action === "test" || b.action === "send") {
    if (subject.length < 3 || body.length < 10) return NextResponse.json({ error: "Add a subject and some content." }, { status: 400 });
    if (id) {
      const row = await db.prepare("SELECT status FROM campaigns WHERE id = ?").bind(id).first<{ status: string }>();
      if (!row) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
      if (row.status === "sent") return NextResponse.json({ error: "This campaign was already sent. Duplicate it to send again." }, { status: 409 });
      await db.prepare("UPDATE campaigns SET subject = ?, preheader = ?, body = ? WHERE id = ?").bind(subject, preheader, body, id).run();
    } else {
      const r = await db
        .prepare("INSERT INTO campaigns (subject, preheader, body, created_by) VALUES (?, ?, ?, ?) RETURNING id")
        .bind(subject, preheader, body, actor)
        .first<{ id: number }>();
      id = Number(r?.id);
    }
  }

  if (b.action === "save") return NextResponse.json({ ok: true, id });

  if (b.action === "test") {
    const sent = await sendCampaignEmail({ to: actor, token: "0".repeat(32), subject: `[TEST] ${subject}`, preheader, body });
    if (!sent.ok) return NextResponse.json({ error: sent.error }, { status: 502 });
    return NextResponse.json({ ok: true, id, message: `Test sent to ${actor}.` });
  }

  if (b.action === "send") {
    // Claim the campaign first, so a double click can't send it twice.
    const claim = await db.prepare("UPDATE campaigns SET status = 'sent', sent_at = datetime('now') WHERE id = ? AND status = 'draft'").bind(id).run();
    if (!(claim as { meta: { changes: number } }).meta.changes) return NextResponse.json({ error: "Already sent." }, { status: 409 });
    const list = (await subscribers("subscribed")).slice(0, 2000);
    let ok = 0;
    for (let i = 0; i < list.length; i += 5) {
      const results = await Promise.all(
        list.slice(i, i + 5).map((s) => sendCampaignEmail({ to: s.email, token: s.token, subject, preheader, body })),
      );
      ok += results.filter((r) => r.ok).length;
    }
    await db.prepare("UPDATE campaigns SET sent_count = ? WHERE id = ?").bind(ok, id).run();
    console.log(`[newsletter] ${actor} sent campaign ${id} to ${ok}/${list.length}`);
    return NextResponse.json({ ok: true, id, message: `Sent to ${ok} of ${list.length} subscribers.` });
  }

  if (b.action === "delete") {
    await db.prepare("DELETE FROM campaigns WHERE id = ? AND status = 'draft'").bind(id).run();
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
