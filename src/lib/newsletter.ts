import { getDb } from "@/lib/db";

/**
 * Newsletter subscribers. Joining needs an explicit tick-box consent, which is
 * recorded with its time and source; every email carries a one-click
 * unsubscribe link, and an unsubscribe is permanent until they join again.
 */

export type Subscriber = { email: string; status: "subscribed" | "unsubscribed"; source: string; consentAt: string; token: string };

function token(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** Returns the subscriber's token (new or existing). */
export async function subscribe(email: string, source: string): Promise<{ token: string; isNew: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("No database bound.");
  const existing = await db.prepare("SELECT token, status FROM newsletter WHERE email = ?").bind(email).first<{ token: string; status: string }>();
  if (existing) {
    await db
      .prepare("UPDATE newsletter SET status = 'subscribed', consent_at = datetime('now'), unsub_at = NULL, source = ? WHERE email = ?")
      .bind(source, email)
      .run();
    return { token: existing.token, isNew: existing.status !== "subscribed" };
  }
  const t = token();
  await db.prepare("INSERT INTO newsletter (email, token, source) VALUES (?, ?, ?)").bind(email, t, source).run();
  return { token: t, isNew: true };
}

export async function unsubscribeByToken(t: string): Promise<string | null> {
  if (!/^[a-f0-9]{32}$/.test(t)) return null;
  const db = await getDb();
  if (!db) return null;
  const row = await db.prepare("SELECT email FROM newsletter WHERE token = ?").bind(t).first<{ email: string }>();
  if (!row) return null;
  await db.prepare("UPDATE newsletter SET status = 'unsubscribed', unsub_at = datetime('now') WHERE token = ?").bind(t).run();
  return row.email;
}

export async function subscribers(status: "subscribed" | "all" = "subscribed"): Promise<Subscriber[]> {
  const db = await getDb();
  if (!db) return [];
  const stmt =
    status === "all"
      ? db.prepare("SELECT * FROM newsletter ORDER BY consent_at DESC")
      : db.prepare("SELECT * FROM newsletter WHERE status = 'subscribed' ORDER BY consent_at DESC");
  const { results } = await stmt.all<Record<string, string>>();
  return results.map((r) => ({
    email: r.email,
    status: r.status === "unsubscribed" ? "unsubscribed" : "subscribed",
    source: r.source,
    consentAt: r.consent_at,
    token: r.token,
  }));
}

export type Campaign = { id: number; subject: string; preheader: string; body: string; status: "draft" | "sent"; sentAt: string | null; sentCount: number; createdAt: string };

export async function campaigns(): Promise<Campaign[]> {
  const db = await getDb();
  if (!db) return [];
  const { results } = await db.prepare("SELECT * FROM campaigns ORDER BY id DESC LIMIT 100").all<Record<string, unknown>>();
  return results.map((r) => ({
    id: Number(r.id),
    subject: String(r.subject),
    preheader: String(r.preheader ?? ""),
    body: String(r.body),
    status: r.status === "sent" ? "sent" : "draft",
    sentAt: r.sent_at ? String(r.sent_at) : null,
    sentCount: Number(r.sent_count ?? 0),
    createdAt: String(r.created_at),
  }));
}
