import { getDb } from "@/lib/db";
import { stripeClient, secret } from "@/lib/stripe";
import { fulfil } from "@/lib/fulfil";
import { listOrders } from "@/lib/orders-admin";
import { sendAlertEmail, sendDailySummary } from "@/lib/email";
import { countOpen } from "@/lib/support";
import { countPendingReviews } from "@/lib/reviews";
import { countOpenReturns } from "@/lib/returns";
import { allProducts, availability } from "@/lib/catalog";
import { site } from "@/lib/site";

/**
 * The store watching itself. Each check raises an alert (deduplicated by key,
 * so a problem is reported once, not every hour) and resolves it when the
 * problem goes away. Urgent alerts are emailed straight away; everything shows
 * in Admin → Alerts and in the morning summary.
 */

export type Severity = "urgent" | "warn" | "info";
export type Alert = {
  id: number;
  key: string;
  severity: Severity;
  title: string;
  detail: string;
  link: string | null;
  createdAt: string;
  resolvedAt: string | null;
};

type Row = Record<string, unknown>;
const fromRow = (r: Row): Alert => ({
  id: Number(r.id),
  key: String(r.key),
  severity: (["urgent", "warn", "info"].includes(String(r.severity)) ? r.severity : "info") as Severity,
  title: String(r.title),
  detail: String(r.detail ?? ""),
  link: r.link ? String(r.link) : null,
  createdAt: String(r.created_at),
  resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
});

export async function raiseAlert(a: { key: string; severity: Severity; title: string; detail?: string; link?: string }): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const open = await db.prepare("SELECT id FROM alerts WHERE key = ? AND resolved_at IS NULL").bind(a.key).first();
  if (open) return;
  const row = await db
    .prepare("INSERT INTO alerts (key, severity, title, detail, link) VALUES (?, ?, ?, ?, ?) RETURNING id")
    .bind(a.key, a.severity, a.title, a.detail ?? "", a.link ?? null)
    .first<{ id: number }>();
  console.log(`[alert] ${a.severity} ${a.key}: ${a.title}`);
  if (a.severity === "urgent" && row) {
    const sent = await sendAlertEmail({ title: a.title, detail: a.detail ?? "", link: a.link ? `${site.url}${a.link}` : `${site.url}/admin/alerts` });
    if (sent.ok) await db.prepare("UPDATE alerts SET emailed_at = datetime('now') WHERE id = ?").bind(row.id).run();
  }
}

export async function resolveAlert(key: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.prepare("UPDATE alerts SET resolved_at = datetime('now') WHERE key = ? AND resolved_at IS NULL").bind(key).run();
}

/** Resolve every open alert whose key starts with `prefix` but isn't in `stillOpen`. */
async function resolveMissing(prefix: string, stillOpen: Set<string>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const { results } = await db
    .prepare("SELECT key FROM alerts WHERE resolved_at IS NULL AND key LIKE ?")
    .bind(`${prefix}%`)
    .all<{ key: string }>();
  for (const r of results) if (!stillOpen.has(r.key)) await resolveAlert(r.key);
}

export async function openAlerts(): Promise<Alert[]> {
  const db = await getDb();
  if (!db) return [];
  try {
    const { results } = await db
      .prepare(
        "SELECT * FROM alerts WHERE resolved_at IS NULL ORDER BY CASE severity WHEN 'urgent' THEN 0 WHEN 'warn' THEN 1 ELSE 2 END, id DESC LIMIT 100",
      )
      .all<Row>();
    return results.map(fromRow);
  } catch {
    return [];
  }
}

export async function recentAlerts(limit = 50): Promise<Alert[]> {
  const db = await getDb();
  if (!db) return [];
  const { results } = await db.prepare("SELECT * FROM alerts ORDER BY id DESC LIMIT ?").bind(limit).all<Row>();
  return results.map(fromRow);
}

async function getState(key: string): Promise<string | null> {
  const db = await getDb();
  const r = await db?.prepare("SELECT value FROM ops_state WHERE key = ?").bind(key).first<{ value: string }>();
  return r?.value ?? null;
}
export async function setState(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db
    ?.prepare("INSERT INTO ops_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')")
    .bind(key, value)
    .run();
}

// ----------------------------------------------------------------- checks

/**
 * Every paid checkout in the last 3 days must have been processed. A session
 * that is paid but never stamped "fulfilled" means the webhook was missed:
 * process it now (stock, emails) and record that we did.
 */
export async function reconcilePayments(): Promise<{ checked: number; repaired: string[] }> {
  const stripe = stripeClient(await secret("STRIPE_SECRET_KEY"));
  const since = Math.floor(Date.now() / 1000) - 3 * 86400;
  const res = await stripe.checkout.sessions.list({ limit: 100, created: { gte: since } });
  const repaired: string[] = [];
  let checked = 0;
  for (const s of res.data) {
    if (s.payment_status !== "paid") continue;
    checked++;
    // Give the webhook 20 minutes before stepping in.
    if (s.metadata?.fulfilled === "1" || (s.created ?? 0) > Date.now() / 1000 - 20 * 60) continue;
    const r = await fulfil(stripe, s.id);
    if (r === "done") {
      const ref = s.id.slice(-12).toUpperCase();
      repaired.push(ref);
      await raiseAlert({
        key: `repaired:${s.id}`,
        severity: "info",
        title: `Order ${ref} was missed and has been processed`,
        detail: "Stripe took the payment but our order notification never arrived. Stock was updated and the customer emailed automatically.",
        link: `/admin/orders/${s.id}`,
      });
    }
  }
  // Stripe events that still haven't reached us after an hour mean the webhook is failing.
  const stuck = await stripe.events.list({ limit: 20, delivery_success: false, created: { lte: Math.floor(Date.now() / 1000) - 3600, gte: since } });
  if (stuck.data.length > 0) {
    await raiseAlert({
      key: "stripe-webhook-failing",
      severity: "urgent",
      title: "Stripe can't reach the site's payment webhook",
      detail: `${stuck.data.length} payment event(s) failed to deliver. Orders are being repaired by the hourly check, but the webhook needs fixing.`,
      link: "/admin/alerts",
    });
  } else await resolveAlert("stripe-webhook-failing");
  return { checked, repaired };
}

/** Paid orders waiting more than 2 business days get flagged until they ship. */
export async function checkUnshipped(): Promise<number> {
  const orders = await listOrders(100);
  const open = new Set<string>();
  const now = Date.now();
  for (const o of orders) {
    if (o.status !== "paid") continue;
    if (businessHoursSince(o.created * 1000, now) < 48) continue;
    const key = `unshipped:${o.id}`;
    open.add(key);
    await raiseAlert({
      key,
      severity: "warn",
      title: `Order ${o.ref} hasn't shipped yet`,
      detail: `Paid ${new Date(o.created * 1000).toLocaleDateString("en-US", { timeZone: "America/Chicago" })}. Our promise is dispatch within ${site.policy.handlingDays}.`,
      link: `/admin/orders/${o.id}`,
    });
  }
  await resolveMissing("unshipped:", open);
  return open.size;
}

/** Hours elapsed counting only Monday–Friday. */
function businessHoursSince(from: number, to: number): number {
  let h = 0;
  for (let t = from; t < to; t += 3600_000) {
    const d = new Date(t).getUTCDay();
    if (d !== 0 && d !== 6) h++;
  }
  return h;
}

/** SPF, DKIM and DMARC for the sending domain, looked up over DNS-over-HTTPS. */
export async function checkEmailDns(): Promise<Record<string, string>> {
  const txt = async (name: string) => {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${name}&type=TXT`, { headers: { accept: "application/dns-json" } });
    const j = (await r.json()) as { Answer?: { data: string }[] };
    return (j.Answer ?? []).map((a) => a.data.replace(/^"|"$/g, "").replace(/" "/g, ""));
  };
  const [root, send, dkim, dmarc] = await Promise.all([
    txt("duvcollections.com"),
    txt("send.duvcollections.com"),
    txt("resend._domainkey.duvcollections.com"),
    txt("_dmarc.duvcollections.com"),
  ]);
  const result = {
    spfRoot: root.find((t) => t.startsWith("v=spf1")) ?? "missing",
    spfResend: send.find((t) => t.startsWith("v=spf1")) ?? "missing",
    dkimResend: dkim.some((t) => t.includes("p=")) ? "present" : "missing",
    dmarc: dmarc.find((t) => t.startsWith("v=DMARC1")) ?? "missing",
  };
  const problems: string[] = [];
  if (result.spfResend === "missing") problems.push("SPF for send.duvcollections.com (Resend) is missing");
  if (result.dkimResend === "missing") problems.push("DKIM key for Resend is missing");
  if (result.dmarc === "missing") problems.push("DMARC record is missing");
  if (!result.spfRoot.includes("zoho")) problems.push("Root SPF no longer includes Zoho");
  if (problems.length) {
    await raiseAlert({ key: "email-dns", severity: "urgent", title: "Email authentication records have a problem", detail: problems.join(". ") + ". Order emails may land in spam.", link: "/admin/alerts" });
  } else await resolveAlert("email-dns");
  return result;
}

/** Morning summary to info@, once a day after 8am Texas time. */
export async function maybeDailySummary(): Promise<string> {
  const now = new Date();
  const ctHour = Number(now.toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "America/Chicago" }));
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
  if (ctHour < 8) return "too early";
  if ((await getState("daily-summary")) === today) return "already sent";

  const [orders, alerts, support, reviews, returns, products] = await Promise.all([
    listOrders(100).catch(() => []),
    openAlerts(),
    countOpen(),
    countPendingReviews(),
    countOpenReturns(),
    allProducts(),
  ]);
  const dayAgo = Date.now() / 1000 - 86400;
  const last24 = orders.filter((o) => o.created >= dayAgo && o.status !== "unpaid");
  const toShip = orders.filter((o) => o.status === "paid");
  const soldOut = products.filter((p) => !p.archived && availability(p) === "out-of-stock").length;

  const sent = await sendDailySummary({
    date: today,
    orders: last24.length,
    revenue: last24.reduce((s, o) => s + o.total, 0),
    toShip: toShip.length,
    alerts: alerts.map((a) => ({ severity: a.severity, title: a.title })),
    support,
    reviews,
    returns,
    soldOut,
  });
  if (sent.ok) await setState("daily-summary", today);
  return sent.ok ? "sent" : `failed: ${sent.error}`;
}
