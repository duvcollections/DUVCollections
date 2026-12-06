import { getDb } from "@/lib/db";
import { secret } from "@/lib/stripe";
import { addMessage, createThread } from "@/lib/support";
import { site } from "@/lib/site";

export class WrongMailbox extends Error {
  constructor(public mailbox: string) {
    super(`Signed in to Zoho as ${mailbox}, not ${site.contact.support}.`);
  }
}

/**
 * info@ → Admin → Support.
 *
 * The info@ mailbox lives in Zoho Mail and stays there: this only *reads* it
 * (read-only scopes), so nothing in Zoho is moved, marked or deleted. Every
 * few minutes new customer emails in the Inbox are copied into the support
 * inbox. A reply to one of our support emails ("[DUV-0007]" in the subject)
 * lands on its existing conversation; anything else starts a new one.
 *
 * Replies still go out from the admin as branded emails (support@, reply-to
 * info@), so the customer's next reply comes back here the same way.
 */

const ACCOUNTS = "https://accounts.zoho.com";
const MAIL = "https://mail.zoho.com";
const SCOPES = "ZohoMail.messages.READ,ZohoMail.accounts.READ,ZohoMail.folders.READ";
export const ZOHO_REDIRECT = "https://duvcollections.com/api/admin/zoho/callback";
/** How far back the very first check looks. */
const FIRST_LOOKBACK_MS = 3 * 24 * 3600 * 1000;

type Creds = { id: string; secret: string };

async function zohoCreds(): Promise<Creds | null> {
  try {
    const [id, sec] = await Promise.all([secret("ZOHO_CLIENT_ID"), secret("ZOHO_CLIENT_SECRET")]);
    return id && sec ? { id, secret: sec } : null;
  } catch {
    return null;
  }
}

async function setState(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db
    ?.prepare("INSERT INTO ops_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')")
    .bind(key, value)
    .run();
}

async function readState(key: string): Promise<string | null> {
  const db = await getDb();
  const r = await db?.prepare("SELECT value FROM ops_state WHERE key = ?").bind(key).first<{ value: string }>();
  return r?.value ?? null;
}

export type ZohoStatus = {
  configured: boolean;
  connected: boolean;
  mailbox: string | null;
  lastCheck: string | null;
  lastError: string | null;
  imported: number;
};

export async function zohoStatus(): Promise<ZohoStatus> {
  const db = await getDb();
  const n = await db
    ?.prepare("SELECT COUNT(*) AS n FROM zoho_imported WHERE thread_id IS NOT NULL")
    .first<{ n: number }>()
    .catch(() => null);
  return {
    configured: Boolean(await zohoCreds()),
    connected: Boolean(await readState("zoho-refresh-token")),
    mailbox: await readState("zoho-mailbox"),
    lastCheck: await readState("zoho-last-check"),
    lastError: (await readState("zoho-last-error")) || null,
    imported: Number(n?.n ?? 0),
  };
}

export async function zohoAuthorizeUrl(state: string): Promise<string | null> {
  const c = await zohoCreds();
  if (!c) return null;
  const q = new URLSearchParams({
    client_id: c.id,
    response_type: "code",
    redirect_uri: ZOHO_REDIRECT,
    scope: SCOPES,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `${ACCOUNTS}/oauth/v2/auth?${q}`;
}

let cached: { token: string; exp: number } | null = null;

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch(`${ACCOUNTS}/oauth/v2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  const j = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (!res.ok || j.error || !j.access_token) throw new Error(`Zoho token request failed: ${j.error ?? res.status}`);
  return j;
}

async function api<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${MAIL}${path}`, { headers: { authorization: `Zoho-oauthtoken ${token}` } });
  const j = (await res.json().catch(() => ({}))) as { data?: T; status?: { description?: string } };
  if (!res.ok) throw new Error(`Zoho Mail ${path.split("?")[0]} → ${res.status} ${j.status?.description ?? ""}`.trim());
  return j.data as T;
}

/** Called by the OAuth callback. Stores the refresh token and which mailbox it opened. */
export async function zohoExchangeCode(code: string): Promise<string> {
  const c = await zohoCreds();
  if (!c) throw new Error("Zoho keys aren't set.");
  const j = await tokenRequest({
    grant_type: "authorization_code",
    code,
    client_id: c.id,
    client_secret: c.secret,
    redirect_uri: ZOHO_REDIRECT,
  });
  if (!j.refresh_token) throw new Error("Zoho didn't return a refresh token.");
  cached = { token: j.access_token!, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  const accounts = await api<{ accountId: string; primaryEmailAddress?: string; mailboxAddress?: string; emailAddress?: { mailId: string }[] }[]>(
    "/api/accounts",
    cached.token,
  );
  const acct = accounts[0];
  if (!acct) throw new Error("No mailbox found on that Zoho login.");
  const email = acct.primaryEmailAddress ?? acct.mailboxAddress ?? acct.emailAddress?.[0]?.mailId ?? "";
  // Only the support mailbox may feed Support; anyone else's mail stays private.
  if (email.toLowerCase() !== site.contact.support.toLowerCase()) {
    cached = null;
    throw new WrongMailbox(email);
  }
  const folders = await api<{ folderId: string; folderType: string; folderName: string }[]>(
    `/api/accounts/${acct.accountId}/folders`,
    cached.token,
  );
  const inbox = folders.find((f) => f.folderType === "Inbox" && f.folderName === "Inbox") ?? folders.find((f) => f.folderType === "Inbox");
  if (!inbox) throw new Error("Couldn't find the Inbox folder.");

  await setState("zoho-refresh-token", j.refresh_token);
  await setState("zoho-account-id", acct.accountId);
  await setState("zoho-inbox-folder", inbox.folderId);
  await setState("zoho-mailbox", email);
  await setState("zoho-since", String(Date.now() - FIRST_LOOKBACK_MS));
  await setState("zoho-last-error", "");
  return email;
}

export async function zohoDisconnect(): Promise<void> {
  cached = null;
  for (const k of ["zoho-refresh-token", "zoho-account-id", "zoho-inbox-folder", "zoho-mailbox"]) await setState(k, "");
}

async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const c = await zohoCreds();
  const refresh = await readState("zoho-refresh-token");
  if (!c || !refresh) throw new Error("Zoho isn't connected.");
  const j = await tokenRequest({ grant_type: "refresh_token", refresh_token: refresh, client_id: c.id, client_secret: c.secret });
  cached = { token: j.access_token!, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return cached.token;
}

// ── Parsing helpers ───────────────────────────────────────────────────────

type ZMessage = {
  messageId: string;
  folderId: string;
  subject?: string;
  fromAddress?: string;
  sender?: string;
  receivedTime?: string;
};

const decode = (s: string) =>
  s
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/gi, "&");

/** Email HTML → readable plain text. */
export function htmlToText(html: string): string {
  return decode(
    html
      .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Keep only what the customer just wrote, dropping the quoted earlier messages. */
export function stripQuoted(text: string): string {
  const lines = text.split("\n");
  const cut = lines.findIndex(
    (l, i) =>
      /^On .{4,200}wrote:\s*$/i.test(l.trim()) ||
      (/^On .{4,200}$/i.test(l.trim()) && /wrote:\s*$/i.test(lines[i + 1]?.trim() ?? "")) ||
      /^-{2,}\s*(Original Message|Forwarded message)/i.test(l.trim()) ||
      /^From:\s.+/i.test(l.trim()) && /^(Sent|Date):\s/i.test(lines[i + 1]?.trim() ?? "") ||
      /^_{10,}$/.test(l.trim()),
  );
  const kept = (cut > 0 ? lines.slice(0, cut) : lines).filter((l) => !l.trimStart().startsWith(">"));
  const out = kept.join("\n").trim();
  return out || text.trim();
}

const OWN_DOMAIN = /@duvcollections\.com$/i;
const AUTOMATED = /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|bounce|notifications?|alerts?)[@+.-]/i;

/** Mail we never turn into a support conversation. */
export function isIgnorable(from: string, subject: string): boolean {
  const f = from.toLowerCase();
  if (!f.includes("@")) return true;
  if (OWN_DOMAIN.test(f)) return true; // our own copies, alerts and summaries
  if (AUTOMATED.test(f)) return true;
  if (/^(auto(matic)? ?reply|out of (the )?office|undeliver|delivery status notification)/i.test(subject.trim())) return true;
  return false;
}

export function cleanSubject(s: string): string {
  return s.replace(/^\s*((re|fwd?|aw|sv)\s*:\s*)+/i, "").replace(/\[DUV-\d+\]\s*/i, "").trim() || "(no subject)";
}

function parseFrom(m: ZMessage): { email: string; name: string } {
  const raw = decode(m.fromAddress ?? "");
  const angle = raw.match(/<([^>]+@[^>]+)>/);
  const email = (angle ? angle[1] : raw).trim().toLowerCase();
  const name = decode(m.sender ?? "").replace(/<[^>]*>/g, "").replace(/"/g, "").trim();
  return { email, name: name && name.toLowerCase() !== email ? name : "" };
}

// ── The import ────────────────────────────────────────────────────────────

/**
 * Copy new customer emails from info@'s Inbox into Support. Safe to run as
 * often as you like: each Zoho message is imported once.
 */
export async function pullZohoInbox(): Promise<{ checked: number; imported: number; skipped: number }> {
  const db = await getDb();
  if (!db) return { checked: 0, imported: 0, skipped: 0 };
  if (!(await readState("zoho-refresh-token"))) return { checked: 0, imported: 0, skipped: 0 };

  try {
    const token = await accessToken();
    const acct = await readState("zoho-account-id");
    const folder = await readState("zoho-inbox-folder");
    if (!acct || !folder) throw new Error("Zoho mailbox details are missing; reconnect.");
    const since = Number((await readState("zoho-since")) ?? 0);

    const list = await api<ZMessage[]>(
      `/api/accounts/${acct}/messages/view?folderId=${folder}&start=1&limit=50&sortorder=false&includeto=true`,
      token,
    );
    const fresh = (list ?? []).filter((m) => Number(m.receivedTime ?? 0) >= since).reverse(); // oldest first

    let imported = 0;
    let skipped = 0;
    let newest = since;
    for (const m of fresh) {
      newest = Math.max(newest, Number(m.receivedTime ?? 0));
      const seen = await db.prepare("SELECT 1 FROM zoho_imported WHERE message_id = ?").bind(m.messageId).first();
      if (seen) continue;

      const subject = decode(m.subject ?? "");
      const { email, name } = parseFrom(m);
      if (isIgnorable(email, subject)) {
        await db.prepare("INSERT OR IGNORE INTO zoho_imported (message_id, thread_id) VALUES (?, NULL)").bind(m.messageId).run();
        skipped++;
        continue;
      }

      const content = await api<{ content?: string }>(
        `/api/accounts/${acct}/folders/${m.folderId}/messages/${m.messageId}/content`,
        token,
      );
      const body = stripQuoted(htmlToText(content?.content ?? "")).slice(0, 20_000) || "(empty message)";

      // A reply to one of our support emails goes back on its conversation.
      let threadId: number | null = null;
      const ref = subject.match(/\[?DUV-(\d{1,6})\]?/i);
      if (ref) {
        const t = await db
          .prepare("SELECT id FROM support_threads WHERE id = ? AND lower(email) = ?")
          .bind(Number(ref[1]), email)
          .first<{ id: number }>();
        threadId = t ? Number(t.id) : null;
      }
      // Otherwise a follow-up with the same subject from the same person this month.
      if (!threadId) {
        const t = await db
          .prepare(
            `SELECT id FROM support_threads WHERE lower(email) = ? AND subject = ? AND status != 'closed'
             AND updated_at >= datetime('now', '-30 days') ORDER BY id DESC LIMIT 1`,
          )
          .bind(email, cleanSubject(subject))
          .first<{ id: number }>();
        threadId = t ? Number(t.id) : null;
      }

      if (threadId) {
        await addMessage(threadId, "in", email, body);
      } else {
        // Order numbers are 12 letters/digits, usually written after "order".
        const orderRe = /\border\s*(?:#|no\.?|number)?\s*:?\s*([A-Za-z0-9]{12})\b/i;
        const order = (subject.match(orderRe) ?? body.match(orderRe))?.[1];
        const t = await createThread({
          email,
          name,
          subject: cleanSubject(subject),
          topic: "email",
          orderRef: order && /\d/.test(order) ? order.toUpperCase() : null,
          body,
          source: "email",
        });
        threadId = t?.id ?? null;
      }
      await db.prepare("INSERT OR IGNORE INTO zoho_imported (message_id, thread_id) VALUES (?, ?)").bind(m.messageId, threadId).run();
      imported++;
    }

    // Small overlap so nothing arriving at the same millisecond is missed; duplicates are skipped above.
    if (newest > since) await setState("zoho-since", String(newest - 60_000));
    await setState("zoho-last-check", new Date().toISOString());
    await setState("zoho-last-error", "");
    return { checked: fresh.length, imported, skipped };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await setState("zoho-last-error", msg.slice(0, 300));
    await setState("zoho-last-check", new Date().toISOString());
    throw err;
  }
}
