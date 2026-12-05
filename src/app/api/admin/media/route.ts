import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { getDb } from "@/lib/db";

const MAX_BYTES = 1_500_000;
const TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);

/**
 * Upload one image. The browser has already resized it (max 1600px, WebP),
 * so it fits comfortably in a D1 row. Returns the public URL.
 */
export async function POST(req: NextRequest) {
  let actor: string;
  try {
    actor = (await requireAdmin()).email;
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  const db = await getDb();
  if (!db) return NextResponse.json({ error: "No database bound." }, { status: 503 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No image received." }, { status: 400 });
  if (!TYPES.has(file.type)) return NextResponse.json({ error: "Use a JPG, PNG or WebP image." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "That image is too large (1.5 MB max after resizing)." }, { status: 400 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
  const width = Number(form?.get("width")) || null;
  const height = Number(form?.get("height")) || null;
  const label = String(form?.get("label") ?? file.name ?? "").slice(0, 120);
  await db
    .prepare("INSERT INTO media (id, mime, bytes, width, height, label, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, file.type, bytes, width, height, label, actor)
    .run();
  console.log(`[media] ${actor} uploaded ${id} (${Math.round(bytes.length / 1024)} KB)`);
  return NextResponse.json({ ok: true, url: `/media/${id}` });
}
