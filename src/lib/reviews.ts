import { getDb } from "@/lib/db";

/**
 * Product reviews. Only people with a paid order containing the product can
 * write one (checked against Stripe when submitted), and nothing shows on the
 * site until staff approve it in Admin → Reviews.
 */

export type Review = {
  id: number;
  sku: string;
  name: string;
  rating: number;
  title: string;
  body: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  /** "ebay" = buyer feedback imported from eBay for this listing. */
  source: "site" | "ebay";
  email?: string;
};

type Row = Record<string, unknown>;
const fromRow = (r: Row, withEmail = false): Review => ({
  id: Number(r.id),
  sku: String(r.sku),
  name: String(r.name),
  rating: Number(r.rating),
  title: String(r.title ?? ""),
  body: String(r.body ?? ""),
  status: (["pending", "approved", "rejected"].includes(String(r.status)) ? r.status : "pending") as Review["status"],
  createdAt: String(r.created_at),
  source: r.source === "ebay" ? "ebay" : "site",
  ...(withEmail ? { email: String(r.email) } : {}),
});

/** "Maria Lopez" → "Maria L." — a public review never shows a full surname. */
export function publicName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Verified buyer";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export async function approvedReviews(sku: string): Promise<{ reviews: Review[]; average: number; count: number }> {
  const db = await getDb();
  if (!db) return { reviews: [], average: 0, count: 0 };
  try {
    const { results } = await db
      .prepare("SELECT * FROM reviews WHERE sku = ? AND status = 'approved' ORDER BY created_at DESC LIMIT 50")
      .bind(sku)
      .all<Row>();
    const reviews = results.map((r) => fromRow(r));
    const count = reviews.length;
    const average = count ? reviews.reduce((s, r) => s + r.rating, 0) / count : 0;
    return { reviews, average, count };
  } catch {
    return { reviews: [], average: 0, count: 0 };
  }
}

/** Average and count for many products at once, for grids. */
export async function ratingSummary(): Promise<Map<string, { average: number; count: number }>> {
  const out = new Map<string, { average: number; count: number }>();
  const db = await getDb();
  if (!db) return out;
  try {
    const { results } = await db
      .prepare("SELECT sku, AVG(rating) AS a, COUNT(*) AS n FROM reviews WHERE status = 'approved' GROUP BY sku")
      .all<{ sku: string; a: number; n: number }>();
    for (const r of results) out.set(r.sku, { average: Number(r.a), count: Number(r.n) });
  } catch {}
  return out;
}

export async function reviewedSkus(sessionId: string): Promise<Set<string>> {
  const db = await getDb();
  if (!db) return new Set();
  const { results } = await db.prepare("SELECT sku FROM reviews WHERE session_id = ?").bind(sessionId).all<{ sku: string }>();
  return new Set(results.map((r) => r.sku));
}

export async function addReview(r: {
  sku: string;
  sessionId: string;
  email: string;
  name: string;
  rating: number;
  title: string;
  body: string;
}): Promise<"ok" | "duplicate"> {
  const db = await getDb();
  if (!db) throw new Error("No database bound.");
  const res = await db
    .prepare(
      `INSERT OR IGNORE INTO reviews (sku, session_id, email, name, rating, title, body) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(r.sku, r.sessionId, r.email, r.name, r.rating, r.title, r.body)
    .run();
  return (res as { meta: { changes: number } }).meta.changes ? "ok" : "duplicate";
}

export async function listReviews(status: Review["status"] | "all", source?: Review["source"]): Promise<Review[]> {
  const db = await getDb();
  if (!db) return [];
  const where: string[] = [];
  const args: string[] = [];
  if (status !== "all") (where.push("status = ?"), args.push(status));
  if (source) (where.push("source = ?"), args.push(source));
  const sql = `SELECT * FROM reviews ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC LIMIT 300`;
  const { results } = await db.prepare(sql).bind(...args).all<Row>();
  return results.map((r) => fromRow(r, true));
}

/** Publish every waiting review imported from eBay (Admin → Reviews bulk action). */
export async function approveAllEbay(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const r = await db.prepare("UPDATE reviews SET status = 'approved' WHERE source = 'ebay' AND status = 'pending'").run();
  return Number((r as { meta?: { changes?: number } }).meta?.changes ?? 0);
}

export async function countBySource(): Promise<{ ebayPending: number; ebayTotal: number }> {
  const db = await getDb();
  if (!db) return { ebayPending: 0, ebayTotal: 0 };
  const r = await db
    .prepare("SELECT SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS p, COUNT(*) AS n FROM reviews WHERE source = 'ebay'")
    .first<{ p: number | null; n: number }>()
    .catch(() => null);
  return { ebayPending: Number(r?.p ?? 0), ebayTotal: Number(r?.n ?? 0) };
}

export async function setReviewStatus(id: number, status: Review["status"]): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.prepare("UPDATE reviews SET status = ? WHERE id = ?").bind(status, id).run();
}

export async function countPendingReviews(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  try {
    const r = await db.prepare("SELECT COUNT(*) AS n FROM reviews WHERE status = 'pending'").first<{ n: number }>();
    return Number(r?.n ?? 0);
  } catch {
    return 0;
  }
}
