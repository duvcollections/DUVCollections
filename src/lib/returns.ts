import { getDb } from "@/lib/db";

/**
 * Customer-started returns. A request waits for staff; approving buys a
 * prepaid return label (Shippo, customer → us) and emails it. Who pays for the
 * label follows the returns policy: free when the item arrived damaged or
 * wrong, otherwise deducted from the refund.
 */

export const RETURN_REASONS = {
  damaged: "Arrived damaged or faulty",
  wrong: "Wrong item sent",
  changed: "Changed my mind",
  fit: "Doesn't fit or work for me",
  other: "Something else",
} as const;
export type ReturnReason = keyof typeof RETURN_REASONS;

/** Our fault → we pay for the label. */
export const weCoverLabel = (r: string) => r === "damaged" || r === "wrong";

export type ReturnStatus = "requested" | "approved" | "rejected" | "received" | "refunded";

export type ReturnRequest = {
  id: number;
  sessionId: string;
  orderRef: string;
  email: string;
  items: { title: string; qty: number }[];
  reason: ReturnReason;
  details: string;
  status: ReturnStatus;
  labelUrl: string | null;
  tracking: string | null;
  labelCost: number | null;
  note: string;
  createdAt: string;
  updatedAt: string;
};

type Row = Record<string, unknown>;
const fromRow = (r: Row): ReturnRequest => ({
  id: Number(r.id),
  sessionId: String(r.session_id),
  orderRef: String(r.order_ref),
  email: String(r.email),
  items: (() => {
    try {
      return JSON.parse(String(r.items));
    } catch {
      return [];
    }
  })(),
  reason: (String(r.reason) in RETURN_REASONS ? r.reason : "other") as ReturnReason,
  details: String(r.details ?? ""),
  status: String(r.status) as ReturnStatus,
  labelUrl: r.label_url ? String(r.label_url) : null,
  tracking: r.tracking ? String(r.tracking) : null,
  labelCost: r.label_cost === null || r.label_cost === undefined ? null : Number(r.label_cost),
  note: String(r.note ?? ""),
  createdAt: String(r.created_at),
  updatedAt: String(r.updated_at),
});

export async function openReturnFor(sessionId: string): Promise<ReturnRequest | null> {
  const db = await getDb();
  if (!db) return null;
  const r = await db
    .prepare("SELECT * FROM returns WHERE session_id = ? AND status IN ('requested','approved','received') ORDER BY id DESC LIMIT 1")
    .bind(sessionId)
    .first<Row>();
  return r ? fromRow(r) : null;
}

export async function createReturn(r: {
  sessionId: string;
  orderRef: string;
  email: string;
  items: { title: string; qty: number }[];
  reason: ReturnReason;
  details: string;
}): Promise<ReturnRequest> {
  const db = await getDb();
  if (!db) throw new Error("No database bound.");
  const row = await db
    .prepare(
      "INSERT INTO returns (session_id, order_ref, email, items, reason, details) VALUES (?, ?, ?, ?, ?, ?) RETURNING *",
    )
    .bind(r.sessionId, r.orderRef, r.email, JSON.stringify(r.items), r.reason, r.details)
    .first<Row>();
  return fromRow(row!);
}

export async function listReturns(status: ReturnStatus | "open" | "all"): Promise<ReturnRequest[]> {
  const db = await getDb();
  if (!db) return [];
  const where =
    status === "all" ? "" : status === "open" ? "WHERE status IN ('requested','approved','received')" : "WHERE status = ?";
  const stmt = db.prepare(`SELECT * FROM returns ${where} ORDER BY id DESC LIMIT 200`);
  const { results } = await (status === "all" || status === "open" ? stmt : stmt.bind(status)).all<Row>();
  return results.map(fromRow);
}

export async function getReturn(id: number): Promise<ReturnRequest | null> {
  const db = await getDb();
  if (!db) return null;
  const r = await db.prepare("SELECT * FROM returns WHERE id = ?").bind(id).first<Row>();
  return r ? fromRow(r) : null;
}

export async function updateReturn(
  id: number,
  patch: Partial<{ status: ReturnStatus; labelUrl: string | null; tracking: string | null; labelCost: number | null; note: string }>,
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const sets: string[] = [];
  const vals: unknown[] = [];
  const map: Record<string, string> = { status: "status", labelUrl: "label_url", tracking: "tracking", labelCost: "label_cost", note: "note" };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    sets.push(`${map[k]} = ?`);
    vals.push(v);
  }
  if (!sets.length) return;
  await db
    .prepare(`UPDATE returns SET ${sets.join(", ")}, updated_at = datetime('now') WHERE id = ?`)
    .bind(...vals, id)
    .run();
}

export async function countOpenReturns(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  try {
    const r = await db.prepare("SELECT COUNT(*) AS n FROM returns WHERE status = 'requested'").first<{ n: number }>();
    return Number(r?.n ?? 0);
  } catch {
    return 0;
  }
}
