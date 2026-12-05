import { NextRequest, NextResponse } from "next/server";
import { currentCustomer } from "@/lib/account";
import { getDb } from "@/lib/db";

const STATE = /^[A-Z]{2}$/;
const ZIP = /^\d{5}(-\d{4})?$/;

/** Add, delete or make-default a saved address for the signed-in customer. */
export async function POST(req: NextRequest) {
  const email = await currentCustomer();
  if (!email) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ error: "Unavailable." }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Record<string, string | number | undefined>;

  if (b.action === "delete" || b.action === "default") {
    const id = Number(b.id);
    if (b.action === "delete") {
      await db.prepare("DELETE FROM customer_addresses WHERE id = ? AND email = ?").bind(id, email).run();
    } else {
      await db.batch([
        db.prepare("UPDATE customer_addresses SET is_default = 0 WHERE email = ?").bind(email),
        db.prepare("UPDATE customer_addresses SET is_default = 1 WHERE id = ? AND email = ?").bind(id, email),
      ]);
    }
    return NextResponse.json({ ok: true });
  }

  const f = (k: string, max = 100) => String(b[k] ?? "").trim().slice(0, max);
  const a = { name: f("name", 80), line1: f("line1"), line2: f("line2"), city: f("city", 60), state: f("state", 2).toUpperCase(), zip: f("zip", 10), phone: f("phone", 25) };
  if (!a.name || !a.line1 || !a.city) return NextResponse.json({ error: "Name, street and city are needed." }, { status: 400 });
  if (!STATE.test(a.state)) return NextResponse.json({ error: "Use the 2-letter state code, like TX." }, { status: 400 });
  if (!ZIP.test(a.zip)) return NextResponse.json({ error: "That ZIP code doesn't look right." }, { status: 400 });
  const count = await db.prepare("SELECT COUNT(*) AS n FROM customer_addresses WHERE email = ?").bind(email).first<{ n: number }>();
  if (Number(count?.n ?? 0) >= 10) return NextResponse.json({ error: "You can save up to 10 addresses." }, { status: 400 });
  await db
    .prepare(
      `INSERT INTO customer_addresses (email, name, line1, line2, city, state, zip, phone, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(email, a.name, a.line1, a.line2, a.city, a.state, a.zip, a.phone, Number(count?.n ?? 0) === 0 ? 1 : 0)
    .run();
  return NextResponse.json({ ok: true });
}
