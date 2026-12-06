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

export async function ebayStatus(): Promise<{ configured: boolean; connected: boolean; baselineAt: string | null; lastPull: string | null; lastError: string | null; mapped: number }> {
  const db = await getDb();
  const mapped = await db
    ?.prepare("SELECT COUNT(*) AS n FROM products WHERE ebay_item_id IS NOT NULL AND ebay_item_id != '' AND archived = 0")
    .first<{ n: number }>()
    .catch(() => null);
  return {
    configured: Boolean(await ebayCreds()),
    connected: Boolean((await readState("ebay-refresh-token")) || (await readState("ebay-refresh-token-hold"))),
    baselineAt: (await readState("ebay-baseline-at")) || null,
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

async function accessToken(allowHeld = false): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const c = await ebayCreds();
  const refresh =
    (await readState("ebay-refresh-token")) || (allowHeld ? await readState("ebay-refresh-token-hold") : null);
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
/** Sync only runs once a baseline exists (see takeBaseline). */
async function baselineTaken(): Promise<boolean> {
  return Boolean(await readState("ebay-baseline-at"));
}

export async function pullEbayOrders(): Promise<{ orders: number; applied: number }> {
  const db = await getDb();
  if (!db || !(await baselineTaken())) return { orders: 0, applied: 0 };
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
  if (!(await readState("ebay-refresh-token")) || !(await baselineTaken())) return false;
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
  if (!db || !(await readState("ebay-refresh-token")) || !(await baselineTaken())) return 0;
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

// ── Baseline ──────────────────────────────────────────────────────────────
//
// The catalogue was imported from eBay, so site stock already reflects past
// eBay sales. Before the first sync we (1) read eBay's live quantities and
// make site stock match them, and (2) mark every recent eBay order as already
// counted, so the first pull doesn't subtract those sales a second time.

export type BaselineRow = { sku: string; title: string; itemId: string; site: number | null; ebay: number | null; active: boolean };

/** Live quantity available on each active eBay listing (Trading API). */
async function ebayActiveQuantities(token: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (let page = 1; page <= 20; page++) {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<GetMyeBaySellingRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ActiveList><Include>true</Include><Pagination><EntriesPerPage>200</EntriesPerPage><PageNumber>${page}</PageNumber></Pagination></ActiveList>
  <DetailLevel>ReturnAll</DetailLevel>
</GetMyeBaySellingRequest>`;
    const res = await fetch("https://api.ebay.com/ws/api.dll", {
      method: "POST",
      headers: {
        "X-EBAY-API-CALL-NAME": "GetMyeBaySelling",
        "X-EBAY-API-SITEID": "0",
        "X-EBAY-API-COMPATIBILITY-LEVEL": "1193",
        "X-EBAY-API-IAF-TOKEN": token,
        "content-type": "text/xml",
      },
      body: xml,
    });
    const text = await res.text();
    if (!res.ok || !/<Ack>(Success|Warning)<\/Ack>/.test(text)) {
      throw new Error(/<LongMessage>([^<]+)<\/LongMessage>/.exec(text)?.[1] ?? `GetMyeBaySelling failed (${res.status}).`);
    }
    const active = /<ActiveList>([\s\S]*?)<\/ActiveList>/.exec(text)?.[1] ?? "";
    for (const item of active.split("<Item>").slice(1)) {
      const id = /<ItemID>(\d+)<\/ItemID>/.exec(item)?.[1];
      const avail = /<QuantityAvailable>(\d+)<\/QuantityAvailable>/.exec(item)?.[1];
      const qty = /<Quantity>(\d+)<\/Quantity>/.exec(item)?.[1];
      const sold = /<QuantitySold>(\d+)<\/QuantitySold>/.exec(item)?.[1];
      if (!id) continue;
      out.set(id, avail !== undefined ? Number(avail) : Math.max(0, Number(qty ?? 0) - Number(sold ?? 0)));
    }
    const pages = Number(/<TotalNumberOfPages>(\d+)<\/TotalNumberOfPages>/.exec(active)?.[1] ?? 1);
    if (page >= pages) break;
  }
  return out;
}

/** Read-only: site stock vs eBay for every linked product. */
export async function baselineReport(): Promise<BaselineRow[]> {
  const db = await getDb();
  if (!db) return [];
  const token = await accessToken(true);
  const live = await ebayActiveQuantities(token);
  const { results } = await db
    .prepare("SELECT sku, title, ebay_item_id, stock FROM products WHERE ebay_item_id IS NOT NULL AND ebay_item_id != '' AND archived = 0 ORDER BY title")
    .all<{ sku: string; title: string; ebay_item_id: string; stock: number | null }>();
  return results.map((r) => ({
    sku: r.sku,
    title: r.title,
    itemId: r.ebay_item_id,
    site: r.stock,
    ebay: live.has(r.ebay_item_id) ? live.get(r.ebay_item_id)! : null,
    active: live.has(r.ebay_item_id),
  }));
}

/**
 * Take the baseline: site stock := eBay's live quantity (active listings only),
 * past 90 days of eBay orders marked as counted, then switch sync on.
 */
export async function takeBaseline(): Promise<{ matched: number; updated: number; ordersMarked: number }> {
  const db = await getDb();
  if (!db) throw new Error("No database.");
  const token = await accessToken(true);
  const rows = await baselineReport();

  let updated = 0;
  for (const r of rows) {
    if (!r.active || r.ebay === null || r.site === r.ebay) continue;
    await db.prepare("UPDATE products SET stock = ?, updated_at = datetime('now') WHERE sku = ?").bind(r.ebay, r.sku).run();
    await log("in", r.sku, r.itemId, `Baseline: stock ${r.site ?? "—"}→${r.ebay} (eBay live quantity)`);
    updated++;
  }

  let ordersMarked = 0;
  const since = new Date(Date.now() - 90 * 86400_000).toISOString();
  let url: string | null =
    `https://api.ebay.com/sell/fulfillment/v1/order?limit=200&filter=${encodeURIComponent(`creationdate:[${since}..]`)}`;
  for (let i = 0; url && i < 50; i++) {
    const res: Response = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
    const j = (await res.json()) as { orders?: { orderId: string }[]; next?: string; errors?: { message: string }[] };
    if (!res.ok) throw new Error(j.errors?.[0]?.message ?? `eBay orders request failed (${res.status}).`);
    for (const o of j.orders ?? []) {
      const r = await db
        .prepare("INSERT OR IGNORE INTO stock_applied (session_id, detail) VALUES (?, 'baseline')")
        .bind(`ebay:${o.orderId}`)
        .run();
      if ((r as { meta?: { changes?: number } }).meta?.changes) ordersMarked++;
    }
    url = j.next ?? null;
  }

  // Switch sync on.
  const held = await readState("ebay-refresh-token-hold");
  if (held) {
    await setState("ebay-refresh-token", held);
    await setState("ebay-refresh-token-hold", "");
  }
  await setState("ebay-baseline-at", new Date().toISOString());
  await log("in", null, null, `Baseline taken: ${rows.filter((r) => r.active).length} live listings, ${updated} stock levels updated, ${ordersMarked} past eBay orders marked as counted.`);
  return { matched: rows.filter((r) => r.active).length, updated, ordersMarked };
}

// ── eBay feedback → product reviews ───────────────────────────────────────
//
// Buyer feedback left on eBay for a listing linked to a product here becomes a
// review of that product, marked "Verified eBay buyer". eBay feedback has no
// stars, so Positive = 5, Neutral = 3, Negative = 1. Every imported review
// waits in Admin → Reviews like any other. eBay's automatic "delivered on time"
// feedback isn't written by the buyer, so it's skipped.

const EBAY_AUTO_FEEDBACK = /^(order delivered on time with no (problems|issues)|order completed successfully\s*[—–-]\s*tracked and on time)\.?$/i;
const STARS: Record<string, number> = { Positive: 5, Neutral: 3, Negative: 1 };

type Feedback = { id: string; itemId: string; user: string; text: string; type: string; time: string; itemTitle: string };

async function ebayFeedback(token: string): Promise<Feedback[]> {
  const out: Feedback[] = [];
  for (let page = 1; page <= 50; page++) {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<GetFeedbackRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <FeedbackType>FeedbackReceivedAsSeller</FeedbackType>
  <DetailLevel>ReturnAll</DetailLevel>
  <Pagination><EntriesPerPage>200</EntriesPerPage><PageNumber>${page}</PageNumber></Pagination>
</GetFeedbackRequest>`;
    const res = await fetch("https://api.ebay.com/ws/api.dll", {
      method: "POST",
      headers: {
        "X-EBAY-API-CALL-NAME": "GetFeedback",
        "X-EBAY-API-SITEID": "0",
        "X-EBAY-API-COMPATIBILITY-LEVEL": "1193",
        "X-EBAY-API-IAF-TOKEN": token,
        "content-type": "text/xml",
      },
      body: xml,
    });
    const text = await res.text();
    if (!res.ok || !/<Ack>(Success|Warning)<\/Ack>/.test(text)) {
      throw new Error(/<LongMessage>([^<]+)<\/LongMessage>/.exec(text)?.[1] ?? `GetFeedback failed (${res.status}).`);
    }
    const tag = (s: string, t: string) => new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(s)?.[1] ?? "";
    const blocks = text.split("<FeedbackDetail>").slice(1);
    for (const b of blocks) {
      if (tag(b, "Role") && tag(b, "Role") !== "Seller") continue;
      out.push({
        id: tag(b, "FeedbackID"),
        itemId: tag(b, "ItemID"),
        user: tag(b, "CommentingUser"),
        text: decodeXml(tag(b, "CommentText")).trim(),
        type: tag(b, "CommentType"),
        time: tag(b, "CommentTime"),
        itemTitle: decodeXml(tag(b, "ItemTitle")),
      });
    }
    const pages = Number(/<TotalNumberOfPages>(\d+)<\/TotalNumberOfPages>/.exec(text)?.[1] ?? 1);
    if (page >= pages || blocks.length === 0) break;
  }
  return out;
}

const decodeXml = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

async function trading(token: string, call: string, body: string): Promise<string> {
  const res = await fetch("https://api.ebay.com/ws/api.dll", {
    method: "POST",
    headers: {
      "X-EBAY-API-CALL-NAME": call,
      "X-EBAY-API-SITEID": "0",
      "X-EBAY-API-COMPATIBILITY-LEVEL": "1193",
      "X-EBAY-API-IAF-TOKEN": token,
      "content-type": "text/xml",
    },
    body: `<?xml version="1.0" encoding="utf-8"?><${call}Request xmlns="urn:ebay:apis:eBLBaseComponents">${body}</${call}Request>`,
  });
  return res.text();
}

const normTitle = (t: string) => decodeXml(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Current listing eBay title (normalised) → our SKU. */
async function currentTitleMap(token: string): Promise<Map<string, string>> {
  const db = await getDb();
  const out = new Map<string, string>();
  if (!db) return out;
  const { results } = await db
    .prepare("SELECT sku, ebay_item_id FROM products WHERE ebay_item_id IS NOT NULL AND ebay_item_id != ''")
    .all<{ sku: string; ebay_item_id: string }>();
  const skuByItem = new Map(results.map((r) => [r.ebay_item_id, r.sku]));
  const dup = new Set<string>();
  for (let page = 1; page <= 20; page++) {
    const text = await trading(
      token,
      "GetMyeBaySelling",
      `<ActiveList><Include>true</Include><Pagination><EntriesPerPage>200</EntriesPerPage><PageNumber>${page}</PageNumber></Pagination></ActiveList>`,
    );
    const active = /<ActiveList>([\s\S]*?)<\/ActiveList>/.exec(text)?.[1] ?? "";
    for (const item of active.split("<Item>").slice(1)) {
      const id = /<ItemID>(\d+)<\/ItemID>/.exec(item)?.[1];
      const title = /<Title>([\s\S]*?)<\/Title>/.exec(item)?.[1];
      const sku = id ? skuByItem.get(id) : undefined;
      if (!title || !sku) continue;
      const k = normTitle(title);
      if (out.has(k) && out.get(k) !== sku) dup.add(k);
      out.set(k, sku);
    }
    const pages = Number(/<TotalNumberOfPages>(\d+)<\/TotalNumberOfPages>/.exec(active)?.[1] ?? 1);
    if (page >= pages) break;
  }
  for (const k of dup) out.delete(k); // two products share a title: not confident
  return out;
}

/**
 * Work out which product an older eBay listing was for: same SKU, or exactly
 * the same eBay title as a current listing. Looked up once and remembered.
 */
async function resolveOldItems(token: string, itemIds: string[]): Promise<Map<string, string>> {
  const db = await getDb();
  const out = new Map<string, string>();
  if (!db || itemIds.length === 0) return out;
  const known = new Map<string, string | null>();
  for (let i = 0; i < itemIds.length; i += 90) {
    const chunk = itemIds.slice(i, i + 90);
    const { results } = await db
      .prepare(`SELECT item_id, sku FROM ebay_item_alias WHERE item_id IN (${chunk.map(() => "?").join(",")})`)
      .bind(...chunk)
      .all<{ item_id: string; sku: string | null }>();
    for (const r of results) known.set(r.item_id, r.sku);
  }
  const todo = itemIds.filter((id) => !known.has(id));
  if (todo.length) {
    const { results: prods } = await db.prepare("SELECT sku FROM products").all<{ sku: string }>();
    const skus = new Set(prods.map((p) => p.sku.toUpperCase()));
    const titles = await currentTitleMap(token);
    for (let i = 0; i < todo.length; i += 8) {
      await Promise.all(
        todo.slice(i, i + 8).map(async (id) => {
          const text = await trading(token, "GetItem", `<ItemID>${id}</ItemID><OutputSelector>Item.Title</OutputSelector><OutputSelector>Item.SKU</OutputSelector>`).catch(() => "");
          const ok = /<Ack>(Success|Warning)<\/Ack>/.test(text);
          const title = /<Title>([\s\S]*?)<\/Title>/.exec(text)?.[1] ?? "";
          const ebaySku = (/<SKU>([\s\S]*?)<\/SKU>/.exec(text)?.[1] ?? "").trim().toUpperCase();
          let sku: string | null = null;
          let how = ok ? "none" : "unavailable";
          if (ebaySku && skus.has(ebaySku)) {
            sku = prods.find((p) => p.sku.toUpperCase() === ebaySku)!.sku;
            how = "sku";
          } else if (title && titles.has(normTitle(title))) {
            sku = titles.get(normTitle(title))!;
            how = "title";
          }
          await db
            .prepare("INSERT OR REPLACE INTO ebay_item_alias (item_id, sku, title, how) VALUES (?, ?, ?, ?)")
            .bind(id, sku, decodeXml(ok ? title : (/<LongMessage>([^<]+)<\/LongMessage>/.exec(text)?.[1] ?? "no response")).slice(0, 200), how)
            .run();
          known.set(id, sku);
        }),
      );
    }
  }
  for (const [id, sku] of known) if (sku) out.set(id, sku);
  return out;
}

/** eBay usernames are shown masked, the way eBay itself shows them: "j***n". */
const maskUser = (u: string) => (u.length <= 2 ? `${u[0] ?? "e"}***` : `${u[0]}***${u[u.length - 1]}`);

/**
 * Import eBay feedback as product reviews. With dryRun, only reports what it
 * would do. Safe to repeat: each feedback is imported once.
 */
export async function importEbayFeedback(dryRun = false): Promise<{
  total: number;
  linked: number;
  skippedAuto: number;
  skippedEmpty: number;
  unlinked: number;
  imported: number;
  byType: Record<string, number>;
  sample: { product: string; type: string; text: string }[];
  unlinkedTitles?: { itemId: string; title: string; n: number; written: number }[];
}> {
  const db = await getDb();
  if (!db) throw new Error("No database.");
  const token = await accessToken(true);
  const all = await ebayFeedback(token);
  const { results } = await db
    .prepare("SELECT sku, title, ebay_item_id FROM products WHERE ebay_item_id IS NOT NULL AND ebay_item_id != ''")
    .all<{ sku: string; title: string; ebay_item_id: string }>();
  const byItem = new Map(results.map((r) => [r.ebay_item_id, r]));
  // Feedback on older listings of the same product (relists, ended listings).
  const titleBySku = new Map(results.map((r) => [r.sku, r.title]));
  const oldIds = [...new Set(all.map((f) => f.itemId).filter((id) => id && !byItem.has(id)))];
  const aliases = await resolveOldItems(token, oldIds);
  for (const [id, sku] of aliases) byItem.set(id, { sku, title: titleBySku.get(sku) ?? sku, ebay_item_id: id });

  let skippedAuto = 0, skippedEmpty = 0, unlinked = 0, linked = 0, imported = 0;
  const byType: Record<string, number> = {};
  const sample: { product: string; type: string; text: string }[] = [];
  const unl = new Map<string, { itemId: string; title: string; n: number; written: number }>();
  // Every written buyer feedback → store reviews (/reviews), linked or not.
  if (!dryRun) {
    for (const f of all) {
      if (!f.text || EBAY_AUTO_FEEDBACK.test(f.text) || !STARS[f.type]) continue;
      const when = f.time ? f.time.replace("T", " ").replace(/\.\d+Z$|Z$/, "") : null;
      await db
        .prepare(
          `INSERT INTO ebay_feedback (feedback_id, buyer, comment, type, item_id, item_title, sku, left_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(feedback_id) DO UPDATE SET sku = excluded.sku, item_title = excluded.item_title`,
        )
        .bind(f.id, maskUser(f.user), f.text.slice(0, 2000), f.type, f.itemId || null, f.itemTitle.slice(0, 200), byItem.get(f.itemId)?.sku ?? null, when)
        .run();
    }
  }

  for (const f of all) {
    const p = byItem.get(f.itemId);
    if (!p) {
      unlinked++;
      const u = unl.get(f.itemId) ?? { itemId: f.itemId, title: f.itemTitle, n: 0, written: 0 };
      u.n++;
      if (f.text && !EBAY_AUTO_FEEDBACK.test(f.text)) u.written++;
      unl.set(f.itemId, u);
      continue;
    }
    if (!f.text) { skippedEmpty++; continue; }
    if (EBAY_AUTO_FEEDBACK.test(f.text)) { skippedAuto++; continue; }
    const rating = STARS[f.type];
    if (!rating) continue;
    linked++;
    byType[f.type] = (byType[f.type] ?? 0) + 1;
    if (sample.length < 8) sample.push({ product: p.title, type: f.type, text: f.text.slice(0, 140) });
    if (dryRun) continue;
    const when = f.time ? f.time.replace("T", " ").replace(/\.\d+Z$|Z$/, "") : null;
    const r = await db
      .prepare(
        `INSERT OR IGNORE INTO reviews (sku, session_id, email, name, rating, title, body, status, source, created_at)
         VALUES (?, ?, '', ?, ?, '', ?, 'pending', 'ebay', COALESCE(?, datetime('now')))`,
      )
      .bind(p.sku, `ebay:${f.id}`, maskUser(f.user), rating, f.text.slice(0, 2000), when)
      .run();
    if ((r as { meta?: { changes?: number } }).meta?.changes) imported++;
  }
  if (!dryRun) await setState("ebay-feedback-last", new Date().toISOString());
  const unlinkedTitles = dryRun ? [...unl.values()].sort((a, b) => b.n - a.n) : undefined;
  return { total: all.length, linked, skippedAuto, skippedEmpty, unlinked, imported, byType, sample, unlinkedTitles };
}
