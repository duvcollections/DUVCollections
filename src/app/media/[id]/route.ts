import { getDb } from "@/lib/db";

/**
 * Serves images uploaded in admin. Ids are random and an image never changes
 * once stored, so it can be cached by browsers and Cloudflare for a year.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{8,40}$/.test(id)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  if (!db) return new Response("Not found", { status: 404 });
  const row = await db
    .prepare("SELECT mime, bytes FROM media WHERE id = ?")
    .bind(id)
    .first<{ mime: string; bytes: ArrayBuffer | number[] }>();
  if (!row) return new Response("Not found", { status: 404 });
  const body = row.bytes instanceof ArrayBuffer ? row.bytes : new Uint8Array(row.bytes);
  return new Response(body, {
    headers: {
      "content-type": row.mime,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
