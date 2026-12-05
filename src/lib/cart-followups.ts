import { getDb } from "@/lib/db";
import { sendAbandonedCartEmail } from "@/lib/email";
import { listOrdersForEmail } from "@/lib/orders-admin";

/** Queues the 24-hour cart reminder. Never throws. */
export async function queueCartFollowup(f: {
  sessionId: string;
  email: string;
  name: string | null;
  restore: string;
  items: { title: string; qty: number }[];
  dueAt: number;
}): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db
      .prepare(
        "INSERT OR IGNORE INTO cart_followups (session_id, email, name, restore, items, due_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .bind(f.sessionId, f.email, f.name, f.restore, JSON.stringify(f.items), f.dueAt)
      .run();
  } catch (err) {
    console.error("[cart] could not queue follow-up:", err);
  }
}

/**
 * Sends due follow-ups. Skips anyone who has since placed an order or
 * unsubscribed from our emails. Each row is claimed before sending, so
 * overlapping runs can't double-send.
 */
export async function sendDueCartFollowups(): Promise<{ sent: number; skipped: number }> {
  const db = await getDb();
  if (!db) return { sent: 0, skipped: 0 };
  const now = Math.floor(Date.now() / 1000);
  const { results } = await db
    .prepare("SELECT * FROM cart_followups WHERE sent_at IS NULL AND due_at <= ? AND due_at > ? LIMIT 50")
    .bind(now, now - 3 * 86400)
    .all<{ session_id: string; email: string; name: string | null; restore: string; items: string; due_at: number }>();
  let sent = 0;
  let skipped = 0;
  for (const r of results) {
    const claim = await db
      .prepare("UPDATE cart_followups SET sent_at = ? WHERE session_id = ? AND sent_at IS NULL")
      .bind(now, r.session_id)
      .run();
    if (!(claim as { meta: { changes: number } }).meta.changes) continue;

    const unsub = await db
      .prepare("SELECT 1 FROM newsletter WHERE email = ? AND status = 'unsubscribed'")
      .bind(r.email)
      .first();
    const startedAt = r.due_at - 24 * 3600;
    const ordered = (await listOrdersForEmail(r.email, 10).catch(() => [])).some((o) => o.created >= startedAt);
    if (unsub || ordered) {
      skipped++;
      continue;
    }
    const res = await sendAbandonedCartEmail({
      to: r.email,
      name: r.name,
      items: JSON.parse(r.items),
      recoveryUrl: r.restore,
      second: true,
    });
    if (res.ok) sent++;
    else console.error(`[cart] follow-up to ${r.email} failed: ${res.error}`);
  }
  if (sent || skipped) console.log(`[cart] follow-ups: ${sent} sent, ${skipped} skipped`);
  return { sent, skipped };
}
