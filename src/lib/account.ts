import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { secret } from "@/lib/stripe";

/**
 * Customer accounts without passwords: a 6-digit code is emailed, and a
 * signed-in browser holds an opaque session token (only its hash is stored).
 * An account is simply an email address that has proved it can receive mail;
 * orders are found in Stripe by that address.
 */

export const SESSION_COOKIE = "duv_session";
const SESSION_DAYS = 30;
const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Codes are hashed with a server secret, so a database read alone can't use one. */
async function pepper(): Promise<string> {
  return (await secret("CRON_SECRET").catch(() => "")) || "duv-account-codes";
}

export const normalizeEmail = (e: string) => e.trim().toLowerCase();
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Creates a fresh code. Returns null if one was sent under a minute ago. */
export async function issueCode(email: string): Promise<string | null> {
  const db = await getDb();
  if (!db) throw new Error("No database bound.");
  const now = Math.floor(Date.now() / 1000);
  const existing = await db
    .prepare("SELECT expires_at FROM customer_codes WHERE email = ?")
    .bind(email)
    .first<{ expires_at: number }>();
  if (existing && existing.expires_at - CODE_MINUTES * 60 > now - 60) return null;

  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  const code = String(n[0] % 1_000_000).padStart(6, "0");
  await db
    .prepare(
      `INSERT INTO customer_codes (email, code_hash, expires_at, attempts) VALUES (?, ?, ?, 0)
       ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0`,
    )
    .bind(email, await sha256(`${await pepper()}:${email}:${code}`), now + CODE_MINUTES * 60)
    .run();
  return code;
}

/** Checks a code and, if right, starts a session (sets the cookie). */
export async function verifyCode(email: string, code: string): Promise<"ok" | "wrong" | "expired" | "locked"> {
  const db = await getDb();
  if (!db) throw new Error("No database bound.");
  const now = Math.floor(Date.now() / 1000);
  const row = await db
    .prepare("SELECT code_hash, expires_at, attempts FROM customer_codes WHERE email = ?")
    .bind(email)
    .first<{ code_hash: string; expires_at: number; attempts: number }>();
  if (!row || row.expires_at < now) return "expired";
  if (row.attempts >= MAX_ATTEMPTS) return "locked";
  const hash = await sha256(`${await pepper()}:${email}:${code.trim()}`);
  if (hash !== row.code_hash) {
    await db.prepare("UPDATE customer_codes SET attempts = attempts + 1 WHERE email = ?").bind(email).run();
    return "wrong";
  }
  await db.prepare("DELETE FROM customer_codes WHERE email = ?").bind(email).run();

  const raw = new Uint8Array(32);
  crypto.getRandomValues(raw);
  const token = Array.from(raw, (b) => b.toString(16).padStart(2, "0")).join("");
  await db
    .prepare("INSERT INTO customer_sessions (token_hash, email, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256(token), email, now + SESSION_DAYS * 86400)
    .run();
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
  return "ok";
}

/** The signed-in customer's email, or null. */
export async function currentCustomer(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const db = await getDb();
  if (!db) return null;
  try {
    const row = await db
      .prepare("SELECT email, expires_at FROM customer_sessions WHERE token_hash = ?")
      .bind(await sha256(token))
      .first<{ email: string; expires_at: number }>();
    if (!row || row.expires_at < Math.floor(Date.now() / 1000)) return null;
    return row.email;
  } catch {
    return null;
  }
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db?.prepare("DELETE FROM customer_sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  }
  jar.delete(SESSION_COOKIE);
}

export type Address = {
  id: number;
  name: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  isDefault: boolean;
};

export async function listAddresses(email: string): Promise<Address[]> {
  const db = await getDb();
  if (!db) return [];
  const { results } = await db
    .prepare("SELECT * FROM customer_addresses WHERE email = ? ORDER BY is_default DESC, id DESC")
    .bind(email)
    .all<Record<string, unknown>>();
  return results.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    line1: String(r.line1),
    line2: String(r.line2 ?? ""),
    city: String(r.city),
    state: String(r.state),
    zip: String(r.zip),
    phone: String(r.phone ?? ""),
    isDefault: Boolean(Number(r.is_default)),
  }));
}
