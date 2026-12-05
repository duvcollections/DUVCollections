import { getDb } from "@/lib/db";
import { normalize, type HomeConfig } from "@/lib/home-config";

export * from "@/lib/home-config";

type Row = { draft: string | null; published: string | null; updated_at: string; updated_by: string | null; published_at: string | null };

async function readRow(): Promise<Row | null> {
  const db = await getDb();
  if (!db) return null;
  try {
    return await db.prepare("SELECT * FROM site_content WHERE key = 'home'").first<Row>();
  } catch {
    return null;
  }
}

const parse = (s: string | null) => {
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};

/** What shoppers see. */
export async function publishedHome(): Promise<HomeConfig> {
  const row = await readRow();
  return normalize(parse(row?.published ?? null));
}

/** What staff are editing: the draft if there is one, else the published copy. */
export async function draftHome(): Promise<{ config: HomeConfig; hasDraft: boolean; meta: Omit<Row, "draft" | "published"> | null }> {
  const row = await readRow();
  const draft = parse(row?.draft ?? null);
  return {
    config: normalize(draft ?? parse(row?.published ?? null)),
    hasDraft: !!draft,
    meta: row ? { updated_at: row.updated_at, updated_by: row.updated_by, published_at: row.published_at } : null,
  };
}

export async function saveHome(config: HomeConfig, actor: string, publish: boolean): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("No database bound.");
  const json = JSON.stringify(normalize(config));
  if (publish) {
    await db
      .prepare(
        `INSERT INTO site_content (key, draft, published, updated_at, updated_by, published_at)
         VALUES ('home', NULL, ?, datetime('now'), ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET draft = NULL, published = excluded.published,
           updated_at = excluded.updated_at, updated_by = excluded.updated_by, published_at = excluded.published_at`,
      )
      .bind(json, actor)
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO site_content (key, draft, updated_at, updated_by) VALUES ('home', ?, datetime('now'), ?)
         ON CONFLICT(key) DO UPDATE SET draft = excluded.draft, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
      )
      .bind(json, actor)
      .run();
  }
}

export async function discardDraft(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.prepare("UPDATE site_content SET draft = NULL WHERE key = 'home'").run();
}
