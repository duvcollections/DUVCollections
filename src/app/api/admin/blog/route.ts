import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { getDb } from "@/lib/db";
import { slugify } from "@/lib/blog";

/** Create, update, publish, unpublish or delete a blog post. */
export async function POST(req: NextRequest) {
  let actor: string;
  try {
    actor = (await requireAdmin()).email;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof AccessError ? err.message : "Not authorised." },
      { status: 403 },
    );
  }
  const db = await getDb();
  if (!db) return NextResponse.json({ error: "No database bound." }, { status: 503 });

  let b: {
    action?: string; id?: number; title?: string; slug?: string; excerpt?: string;
    body?: string; cover?: string; tag?: string; publish?: boolean;
  };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (b.action === "delete") {
    const id = Number(b.id);
    if (!Number.isInteger(id)) return NextResponse.json({ error: "Which post?" }, { status: 400 });
    await db.prepare("DELETE FROM blog_posts WHERE id = ?").bind(id).run();
    console.log(`[blog] ${actor} deleted post ${id}`);
    return NextResponse.json({ ok: true });
  }

  const title = String(b.title ?? "").trim();
  if (title.length < 3 || title.length > 140) {
    return NextResponse.json({ error: "A title needs 3–140 characters." }, { status: 400 });
  }
  const body = String(b.body ?? "").trim();
  if (body.length > 60000) return NextResponse.json({ error: "That post is too long." }, { status: 400 });
  const excerpt = String(b.excerpt ?? "").trim().slice(0, 300);
  const tag = String(b.tag ?? "Guides").trim().slice(0, 30) || "Guides";
  const coverRaw = String(b.cover ?? "").trim();
  if (coverRaw && !(coverRaw.startsWith("/") && !coverRaw.startsWith("//")) && !/^https:\/\//.test(coverRaw)) {
    return NextResponse.json({ error: "Cover must be an https:// link or a /products/… path." }, { status: 400 });
  }
  const cover = coverRaw || null;
  const slug = slugify(String(b.slug ?? "").trim() || title);
  if (!slug) return NextResponse.json({ error: "That title needs some letters or numbers." }, { status: 400 });

  const clash = await db
    .prepare("SELECT id FROM blog_posts WHERE slug = ? AND id != ?")
    .bind(slug, Number(b.id) || 0)
    .first();
  if (clash) return NextResponse.json({ error: `Another post already uses /blog/${slug}.` }, { status: 409 });

  const status = b.publish ? "published" : "draft";

  if (b.action === "create") {
    const row = await db
      .prepare(
        `INSERT INTO blog_posts (slug, title, excerpt, body, cover, tag, status, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 'published' THEN datetime('now') END) RETURNING id`,
      )
      .bind(slug, title, excerpt, body, cover, tag, status, status)
      .first<{ id: number }>();
    console.log(`[blog] ${actor} created "${title}" (${status})`);
    return NextResponse.json({ ok: true, id: row?.id, slug });
  }

  if (b.action === "update") {
    const id = Number(b.id);
    if (!Number.isInteger(id)) return NextResponse.json({ error: "Which post?" }, { status: 400 });
    await db
      .prepare(
        `UPDATE blog_posts SET slug = ?, title = ?, excerpt = ?, body = ?, cover = ?, tag = ?, status = ?,
           published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, datetime('now')) ELSE published_at END,
           updated_at = datetime('now')
         WHERE id = ?`,
      )
      .bind(slug, title, excerpt, body, cover, tag, status, status, id)
      .run();
    console.log(`[blog] ${actor} updated post ${id} (${status})`);
    return NextResponse.json({ ok: true, id, slug });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
