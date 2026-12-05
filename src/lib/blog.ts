import { getDb } from "@/lib/db";

/**
 * Blog posts, stored in D1 and written from the admin editor.
 *
 * Bodies use a deliberately small Markdown subset (## / ### headings, "- "
 * lists, **bold**, [links](url), blank-line paragraphs). It is rendered to
 * React elements, never to raw HTML, so a post can't inject script into the
 * shop however it is written.
 */

export type Post = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  cover: string | null;
  tag: string;
  status: "draft" | "published";
  publishedAt: string | null;
  updatedAt: string;
  author: string;
};

type Row = Record<string, unknown>;

const fromRow = (r: Row): Post => ({
  id: Number(r.id),
  slug: String(r.slug),
  title: String(r.title),
  excerpt: String(r.excerpt ?? ""),
  body: String(r.body ?? ""),
  cover: r.cover ? String(r.cover) : null,
  tag: String(r.tag ?? "Guides"),
  status: r.status === "published" ? "published" : "draft",
  publishedAt: r.published_at ? String(r.published_at) : null,
  updatedAt: String(r.updated_at ?? ""),
  author: String(r.author ?? "DUV Collections"),
});

/** Published posts, newest first. Empty when there is no database. */
export async function publishedPosts(limit = 100): Promise<Post[]> {
  const db = await getDb();
  if (!db) return [];
  try {
    const { results } = await db
      .prepare("SELECT * FROM blog_posts WHERE status = 'published' ORDER BY published_at DESC LIMIT ?")
      .bind(limit)
      .all<Row>();
    return results.map(fromRow);
  } catch {
    return [];
  }
}

export async function allPosts(): Promise<Post[]> {
  const db = await getDb();
  if (!db) return [];
  try {
    const { results } = await db
      .prepare("SELECT * FROM blog_posts ORDER BY COALESCE(published_at, updated_at) DESC")
      .all<Row>();
    return results.map(fromRow);
  } catch {
    return [];
  }
}

export async function postBySlug(slug: string, includeDrafts = false): Promise<Post | null> {
  const db = await getDb();
  if (!db) return null;
  try {
    const r = await db.prepare("SELECT * FROM blog_posts WHERE slug = ?").bind(slug).first<Row>();
    if (!r) return null;
    const p = fromRow(r);
    return p.status === "published" || includeDrafts ? p : null;
  } catch {
    return null;
  }
}

export async function postById(id: number): Promise<Post | null> {
  const db = await getDb();
  if (!db) return null;
  const r = await db.prepare("SELECT * FROM blog_posts WHERE id = ?").bind(id).first<Row>();
  return r ? fromRow(r) : null;
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** About 220 words a minute, never less than one. */
export function readingMinutes(body: string): number {
  return Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 220));
}

// ---------------------------------------------------------------------------
// Markdown-lite → blocks. Rendering lives in the page; this only parses.

export type Inline = { t: "text" | "bold" | "link"; v: string; href?: string };
export type Block =
  | { k: "h2" | "h3" | "p"; parts: Inline[] }
  | { k: "ul" | "ol"; items: Inline[][] };

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ t: "text", v: s.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: "bold", v: m[1] });
    else out.push({ t: "link", v: m[2], href: safeHref(m[3]) });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ t: "text", v: s.slice(last) });
  return out;
}

/** Only our own paths, https links and mail links survive. */
function safeHref(h: string): string {
  if (h.startsWith("/") && !h.startsWith("//")) return h;
  if (/^https:\/\//i.test(h)) return h;
  if (/^mailto:/i.test(h)) return h;
  return "#";
}

export function parseBody(md: string): Block[] {
  const blocks: Block[] = [];
  const chunks = md.replace(/\r\n/g, "\n").split(/\n{2,}/);
  for (const raw of chunks) {
    const chunk = raw.trim();
    if (!chunk) continue;
    const lines = chunk.split("\n");
    if (chunk.startsWith("### ")) blocks.push({ k: "h3", parts: parseInline(chunk.slice(4)) });
    else if (chunk.startsWith("## ")) blocks.push({ k: "h2", parts: parseInline(chunk.slice(3)) });
    else if (lines.every((l) => /^[-*] /.test(l.trim())))
      blocks.push({ k: "ul", items: lines.map((l) => parseInline(l.trim().slice(2))) });
    else if (lines.every((l) => /^\d+[.)] /.test(l.trim())))
      blocks.push({ k: "ol", items: lines.map((l) => parseInline(l.trim().replace(/^\d+[.)] /, ""))) });
    else blocks.push({ k: "p", parts: parseInline(lines.join(" ")) });
  }
  return blocks;
}
