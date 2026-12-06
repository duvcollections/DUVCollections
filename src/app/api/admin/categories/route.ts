import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/access";
import { getDb } from "@/lib/db";
import { CATEGORY_THEMES } from "@/lib/catalog";

/**
 * Admin → Categories.
 *  { action: "save", category }            create (no id yet) or update
 *  { action: "move", id, dir: "up"|"down" } reorder
 *  { action: "delete", id, moveTo? }        remove; its products move to moveTo first
 */
const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Not authorised" }, { status: 403 });
  }
  const db = await getDb();
  if (!db) return NextResponse.json({ error: "No database." }, { status: 500 });
  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    id?: string;
    dir?: "up" | "down";
    moveTo?: string;
    category?: { id?: string; name?: string; short?: string; blurb?: string; long?: string; theme?: string; hidden?: boolean };
  };

  if (body.action === "save" && body.category) {
    const c = body.category;
    const name = String(c.name ?? "").trim().slice(0, 60);
    if (!name) return NextResponse.json({ error: "Give the category a name." }, { status: 400 });
    const theme = c.theme && c.theme in CATEGORY_THEMES ? c.theme : "cyan";
    const fields = [name, String(c.short ?? "").trim().slice(0, 24) || name, String(c.blurb ?? "").trim().slice(0, 200), String(c.long ?? "").trim().slice(0, 1200), theme, c.hidden ? 1 : 0];
    if (c.id) {
      const r = await db
        .prepare("UPDATE categories SET name = ?, short = ?, blurb = ?, long = ?, theme = ?, hidden = ?, updated_at = datetime('now') WHERE id = ?")
        .bind(...fields, c.id)
        .run();
      if (!(r as { meta?: { changes?: number } }).meta?.changes) return NextResponse.json({ error: "Category not found." }, { status: 404 });
      return NextResponse.json({ ok: true, id: c.id });
    }
    const id = slugify(name);
    if (!id) return NextResponse.json({ error: "Use letters or numbers in the name." }, { status: 400 });
    const clash = await db.prepare("SELECT 1 FROM categories WHERE id = ?").bind(id).first();
    if (clash) return NextResponse.json({ error: `There's already a category at /shop/${id}.` }, { status: 409 });
    const max = await db.prepare("SELECT COALESCE(MAX(sort), -1) AS m FROM categories").first<{ m: number }>();
    await db
      .prepare("INSERT INTO categories (name, short, blurb, long, theme, hidden, id, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(...fields, id, Number(max?.m ?? -1) + 1)
      .run();
    return NextResponse.json({ ok: true, id });
  }

  if (body.action === "move" && body.id) {
    const { results } = await db.prepare("SELECT id FROM categories ORDER BY sort, name").all<{ id: string }>();
    const ids = results.map((r) => r.id);
    const i = ids.indexOf(body.id);
    const j = body.dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return NextResponse.json({ ok: true });
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await db.batch(ids.map((id, n) => db.prepare("UPDATE categories SET sort = ? WHERE id = ?").bind(n, id)));
    return NextResponse.json({ ok: true });
  }

  if (body.action === "delete" && body.id) {
    const n = await db.prepare("SELECT COUNT(*) AS n FROM products WHERE category = ?").bind(body.id).first<{ n: number }>();
    const count = Number(n?.n ?? 0);
    if (count > 0) {
      if (!body.moveTo || body.moveTo === body.id)
        return NextResponse.json({ error: `It still has ${count} products. Choose where to move them first.` }, { status: 400 });
      const target = await db.prepare("SELECT 1 FROM categories WHERE id = ?").bind(body.moveTo).first();
      if (!target) return NextResponse.json({ error: "That destination category doesn't exist." }, { status: 400 });
    }
    await db.batch([
      ...(count > 0 ? [db.prepare("UPDATE products SET category = ?, updated_at = datetime('now') WHERE category = ?").bind(body.moveTo!, body.id)] : []),
      db.prepare("DELETE FROM categories WHERE id = ?").bind(body.id),
    ]);
    return NextResponse.json({ ok: true, moved: count });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
