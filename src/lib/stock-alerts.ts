import { getDb } from "@/lib/db";
import { sendBackInStockEmail } from "@/lib/email";
import { site } from "@/lib/site";

/** Records a "tell me when it's back" request. One per email per product. */
export async function addStockAlert(sku: string, email: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("No database bound.");
  await db
    .prepare(
      `INSERT INTO stock_alerts (sku, email) VALUES (?, ?)
       ON CONFLICT(sku, email) DO UPDATE SET notified_at = NULL, created_at = datetime('now')`,
    )
    .bind(sku, email)
    .run();
}

/**
 * Emails everyone waiting on a product that is back in stock, once each.
 * Called after a stock change. Never throws: a failed email must not undo
 * the stock update that triggered it.
 */
export async function notifyBackInStock(p: { sku: string; slug: string; title: string; price: number; image?: string }): Promise<number> {
  try {
    const db = await getDb();
    if (!db) return 0;
    const { results } = await db
      .prepare("SELECT id, email FROM stock_alerts WHERE sku = ? AND notified_at IS NULL LIMIT 500")
      .bind(p.sku)
      .all<{ id: number; email: string }>();
    let sent = 0;
    for (const r of results) {
      // Claim before sending, so two saves at once can't email twice.
      const claim = await db
        .prepare("UPDATE stock_alerts SET notified_at = datetime('now') WHERE id = ? AND notified_at IS NULL")
        .bind(r.id)
        .run();
      if (!(claim as { meta: { changes: number } }).meta.changes) continue;
      const res = await sendBackInStockEmail({
        to: r.email,
        title: p.title,
        price: p.price,
        url: `${site.url}/product/${p.slug}`,
        image: p.image ? (p.image.startsWith("/") ? `${site.url}${p.image}` : p.image) : null,
      });
      if (res.ok) sent++;
      else console.error(`[stock-alert] email to ${r.email} failed: ${res.error}`);
    }
    if (sent) console.log(`[stock-alert] ${p.sku} back in stock — told ${sent} shopper(s)`);
    return sent;
  } catch (err) {
    console.error("[stock-alert] notify failed:", err);
    return 0;
  }
}

export async function countStockAlerts(): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const db = await getDb();
  if (!db) return out;
  try {
    const { results } = await db
      .prepare("SELECT sku, COUNT(*) AS n FROM stock_alerts WHERE notified_at IS NULL GROUP BY sku")
      .all<{ sku: string; n: number }>();
    for (const r of results) out.set(r.sku, Number(r.n));
  } catch {}
  return out;
}
