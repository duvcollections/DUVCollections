import { getDb } from "@/lib/db";
import { secret } from "@/lib/stripe";
import { applyStockForOrder } from "@/lib/products-repo";

/**
 * Two-way stock sync with eBay.
 *
 *  eBay → site: every hour, read paid eBay orders (Fulfillment API) and take
 *               the sold quantity off the matching product here. Each eBay
 *               order is applied once (same guard as website orders).
 *  site → eBay: after any website sale or stock edit, set the listing's
 *               quantity on eBay to our stock (Trading API ReviseInventoryStatus,
 *               which works on listings made in Seller Hub).
 *
 * Products are matched by products.ebay_item_id (filled in by the eBay import).
 * Needs EBAY_CLIENT_ID, EBAY_CLIENT_SECRET, EBAY_RUNAME secrets and a one-time
 * "Connect eBay" consent by the account owner, which stores a refresh token.
 */

const AUTH = "https://auth.ebay.com/oauth2/authorize";
const TOKEN = "https://api.ebay.com/identity/v1/oauth2/token";
const SCOPES = [
  "https://api.ebay.com/oauth/api_scope",
  "https://api.ebay.com/oauth/api_scope/sell.inventory",
  "https://api.ebay.com/oauth/api_scope/sell.fulfillment.readonly",
].join(" ");

type Creds = { id: string; secret: string; runame: string };

export async function ebayCreds(): Promise<Creds | null> {
  try {
    const [id, sec, runame] = await Promise.all([secret("EBAY_CLIENT_ID"), secret("EBAY_CLIENT_SECRET"), secret("EBAY_RUNAME")]);
    return { id, secret: sec, runame };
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

export async function ebayStatus(): Promise<{ configured: boolean; connected: boolean; lastPull: string | null; lastError: string | null; mapped: number }> {
  const db = await getDb();
  const mapped = await db
    ?.prepare("SELECT COUNT(*) AS n FROM products WHERE ebay_item_id IS NOT NULL AND ebay_item_id != '' AND archived = 0")
    .first<{ n: number }>()
    .catch(() => null);
  return {
    configured: Boolean(await ebayCreds()),
    connected: Boolean(await readState("ebay-refresh-token")),
    lastPull: await readState("ebay-last-pull"),
    lastError: await readState("ebay-last-error"),
    mapped: Number(mapped?.n ?? 0),
  };
}

export async function authorizeUrl(state: string): Promise<string | null> {
  const c = await ebayCreds();
  if (!c) return null;
  const q = new URLSearchParams({ client_id: c.id, response_type: "code", redirect_uri: c.runame, scope: SCOPES, state });
  return `${AUTH}?${q}`;
}

const basic = (c: Creds) => `Basic ${btoa(`${c.id}:${c.secret}`)}`;

/** Called by the OAuth callback with the code eBay sends back. */
export async function exchangeCode(code: string): Promise<void> {
  const c = await ebayCreds();
  if (!c) throw new Error("eBay keys aren't set.");
  const res = await fetch(TOKEN, {
    method: "POST",
    headers: { authorization: basic(c), "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: c.runame }),
  });
  const j = (await res.json()) as { refresh_token?: string; error_description?: string };
  if (!res.ok || !j.refresh_token) throw new Error(j.error_description ?? `eBay token exchange failed (${res.status}).`);
  await setState("ebay-refresh-token", j.refresh_token);
  await setState("ebay-access-token", "");
}

let cached: { token: string; exp: number } | null = null;

async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const c = await ebayCreds();
  const refresh = await readState("ebay-refresh-token");
  if (!c || !refresh) throw new Error("eBay isn't connected.");
  const res = await fetch(TOKEN, {
    method: "POST",
    headers: { authorization: basic(c), "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh, scope: SCOPES }),
  });
  const j = (await res.json()) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!res.ok || !j.access_token) throw new Error(j.error_description ?? `eBay token refresh failed (${res.status}).`);
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 7200) * 1000 };
  return cached.token;
}

async function log(direction: "in" | "out", sku: string | null, itemId: string | null, detail: string, ok = true) {
  const db = await getDb();
  await db
    ?.prepare("INSERT INTO ebay_sync_log (direction, sku, item_id, detail, ok) VALUES (?, ?, ?, ?, ?)")
    .bind(direction, sku, itemId, detail.slice(0, 500), ok ? 1 : 0)
    .run();
}

/** eBay → site: apply the last 3 days of paid eBay orders to our stock. */
export async function pullEbayOrders(): Promise<{ orders: number; applied: number }> {
  const db = await getDb();
  if (!db) return { orders: 0, applied: 0 };
  const token = await accessToken();
  const since = new Date(Date.now() - 3 * 86400_000).toISOString();
  const res = await fetch(
    `https://api.ebay.com/sell/fulfillment/v1/order?limit=100&filter=${encodeURIComponent(`creationdate:[${since}..]`)}`,
    { headers: { authorization: `Bearer ${token}`, "content-type": "application/json" } },
  );
  const j = (await res.json()) as {
    orders?: {
      orderId: string;
      orderPaymentStatus: string;
      cancelStatus?: { cancelState?: string };
      lineItems: { lineItemId: string; legacyItemId: string; quantity: number; title: string }[];
    }[];
    errors?: { message: string }[];
  };
  if (!res.ok) {
    const msg = j.errors?.[0]?.message ?? `eBay orders request failed (${res.status}).`;
    await setState("ebay-last-error", msg);
    throw new Error(msg);
  }
  let applied = 0;
  const changedSkus = new Set<string>();
  for (const o of j.orders ?? []) {
    if (!["PAID", "PARTIALLY_REFUNDED"].includes(o.orderPaymentStatus)) continue;
    if (o.cancelStatus?.cancelState && o.cancelStatus.cancelState !== "NONE_REQUESTED") continue;
    const lines: { sku: string; qty: number }[] = [];
    for (const li of o.lineItems) {
      const p = await db
        .prepare("SELECT sku FROM products WHERE ebay_item_id = ?")
        .bind(li.legacyItemId)
        .first<{ sku: string }>();
      if (!p) continue;
      lines.push({ sku: p.sku, qty: li.quantity });
    }
    if (!lines.length) continue;
    // Same once-only guard as website orders, keyed on the eBay order id.
    const moves = await applyStockForOrder(`ebay:${o.orderId}`, lines, "ebay-sync");
    if (moves === null) continue;
    applied++;
    for (const m of moves) {
      changedSkus.add(m.sku);
      await log("in", m.sku, null, `eBay order ${o.orderId}: stock ${m.before}→${m.after}`);
    }
  }
  await setState("ebay-last-pull", new Date().toISOString());
  await setState("ebay-last-error", "");
  return { orders: j.orders?.length ?? 0, applied };
}

/** site → eBay: set one listing's quantity to our stock. */
export async function pushStock(sku: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const p = await db
    .prepare("SELECT ebay_item_id, stock FROM products WHERE sku = ?")
    .bind(sku)
    .first<{ ebay_item_id: string | null; stock: number | null }>();
  if (!p?.ebay_item_id || p.stock === null) return false;
  if (!(await readState("ebay-refresh-token"))) return false;
  const token = await accessToken();
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<ReviseInventoryStatusRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <InventoryStatus><ItemID>${p.ebay_item_id}</ItemID><Quantity>${Math.max(0, p.stock)}</Quantity></InventoryStatus>
</ReviseInventoryStatusRequest>`;
  const res = await fetch("https://api.ebay.com/ws/api.dll", {
    method: "POST",
    headers: {
      "X-EBAY-API-CALL-NAME": "ReviseInventoryStatus",
      "X-EBAY-API-SITEID": "0",
      "X-EBAY-API-COMPATIBILITY-LEVEL": "1193",
      "X-EBAY-API-IAF-TOKEN": token,
      "content-type": "text/xml",
    },
    body: xml,
  });
  const text = await res.text();
  const ok = res.ok && /<Ack>(Success|Warning)<\/Ack>/.test(text);
  const err = /<LongMessage>([^<]+)<\/LongMessage>/.exec(text)?.[1];
  await log("out", sku, p.ebay_item_id, ok ? `Set eBay quantity to ${p.stock}` : `Failed: ${err ?? res.status}`, ok);
  return ok;
}

/** Best-effort push after a website sale or stock edit. Never throws. */
export async function pushStockSafe(skus: string[]): Promise<void> {
  for (const sku of skus) {
    try {
      await pushStock(sku);
    } catch (err) {
      console.error(`[ebay] push ${sku} failed:`, err);
    }
  }
}

/** Nightly: make every mapped eBay listing match our stock. */
export async function pushAll(): Promise<number> {
  const db = await getDb();
  if (!db || !(await readState("ebay-refresh-token"))) return 0;
  const { results } = await db
    .prepare("SELECT sku FROM products WHERE ebay_item_id IS NOT NULL AND ebay_item_id != '' AND stock IS NOT NULL AND archived = 0")
    .all<{ sku: string }>();
  let n = 0;
  for (const r of results) if (await pushStock(r.sku).catch(() => false)) n++;
  return n;
}

export async function syncLog(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  const { results } = await db
    .prepare("SELECT * FROM ebay_sync_log ORDER BY id DESC LIMIT ?")
    .bind(limit)
    .all<{ id: number; direction: string; sku: string | null; item_id: string | null; detail: string; ok: number; created_at: string }>();
  return results;
}
