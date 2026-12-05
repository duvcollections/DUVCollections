import { NextRequest, NextResponse } from "next/server";
import { bySku, availability } from "@/lib/catalog";
import { addStockAlert } from "@/lib/stock-alerts";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: NextRequest) {
  let b: { sku?: string; email?: string };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 200) return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  const p = await bySku(String(b.sku ?? ""));
  if (!p) return NextResponse.json({ error: "Product not found." }, { status: 404 });
  if (availability(p) !== "out-of-stock") return NextResponse.json({ error: "Good news — it's in stock now." }, { status: 409 });
  await addStockAlert(p.sku, email);
  return NextResponse.json({ ok: true });
}
