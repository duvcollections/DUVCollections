import { getDb } from "@/lib/db";

/**
 * Store reviews: every written feedback buyers left for DUV on eBay
 * (account duvprintsandgifts2024), shown on /reviews and the homepage.
 *
 * Imported nightly with the eBay sync. eBay's automatic "delivered on time"
 * entries and blank feedback are skipped; nothing is reworded. Buyer names are
 * masked the way eBay masks them. Staff can hide an entry (personal details,
 * spam) from Admin → Reviews, but rating alone is never a reason to hide one.
 */

export const EBAY_PROFILE_URL = "https://www.ebay.com/fdbk/feedback_profile/duvprintsandgifts2024";

export type StoreReview = {
  id: string;
  buyer: string;
  comment: string;
  type: "Positive" | "Neutral" | "Negative";
  leftAt: string;
  sku: string | null;
  productTitle: string | null;
  productSlug: string | null;
  hidden: boolean;
};

type Row = Record<string, unknown>;
const fromRow = (r: Row): StoreReview => ({
  id: String(r.feedback_id),
  buyer: String(r.buyer),
  comment: String(r.comment),
  type: (["Positive", "Neutral", "Negative"].includes(String(r.type)) ? r.type : "Positive") as StoreReview["type"],
  leftAt: String(r.left_at ?? ""),
  sku: r.sku ? String(r.sku) : null,
  productTitle: r.p_title ? String(r.p_title) : null,
  productSlug: r.p_slug ? String(r.p_slug) : null,
  hidden: Boolean(Number(r.hidden ?? 0)),
});

const SELECT = `SELECT f.*, p.title AS p_title, p.slug AS p_slug
  FROM ebay_feedback f LEFT JOIN products p ON p.sku = f.sku AND p.archived = 0`;

export async function storeReviews(opts: { page?: number; perPage?: number; includeHidden?: boolean } = {}): Promise<{
  reviews: StoreReview[];
  total: number;
}> {
  const db = await getDb();
  if (!db) return { reviews: [], total: 0 };
  const per = opts.perPage ?? 24;
  const page = Math.max(1, opts.page ?? 1);
  const where = opts.includeHidden ? "" : "WHERE f.hidden = 0";
  try {
    const [{ results }, count] = await Promise.all([
      db.prepare(`${SELECT} ${where} ORDER BY f.left_at DESC LIMIT ? OFFSET ?`).bind(per, (page - 1) * per).all<Row>(),
      db.prepare(`SELECT COUNT(*) AS n FROM ebay_feedback f ${where}`).first<{ n: number }>(),
    ]);
    return { reviews: results.map(fromRow), total: Number(count?.n ?? 0) };
  } catch {
    return { reviews: [], total: 0 };
  }
}

/** Counts across all visible feedback, for the headline numbers. */
export async function storeReviewStats(): Promise<{ total: number; positive: number; neutral: number; negative: number }> {
  const db = await getDb();
  const empty = { total: 0, positive: 0, neutral: 0, negative: 0 };
  if (!db) return empty;
  try {
    const r = await db
      .prepare(
        `SELECT COUNT(*) AS total,
           SUM(type = 'Positive') AS positive, SUM(type = 'Neutral') AS neutral, SUM(type = 'Negative') AS negative
         FROM ebay_feedback WHERE hidden = 0`,
      )
      .first<Record<string, number | null>>();
    return {
      total: Number(r?.total ?? 0),
      positive: Number(r?.positive ?? 0),
      neutral: Number(r?.neutral ?? 0),
      negative: Number(r?.negative ?? 0),
    };
  } catch {
    return empty;
  }
}

export async function setStoreReviewHidden(id: string, hidden: boolean): Promise<void> {
  const db = await getDb();
  await db?.prepare("UPDATE ebay_feedback SET hidden = ? WHERE feedback_id = ?").bind(hidden ? 1 : 0, id).run();
}

/** "2025-02-21 22:11:45" → "February 2025". */
export function monthYear(at: string): string {
  const d = new Date(at.replace(" ", "T") + (at.endsWith("Z") ? "" : "Z"));
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "America/Chicago" });
}
