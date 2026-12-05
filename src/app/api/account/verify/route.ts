import { NextRequest, NextResponse } from "next/server";
import { verifyCode, normalizeEmail } from "@/lib/account";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; code?: string };
  const email = normalizeEmail(String(b.email ?? ""));
  const code = String(b.code ?? "").replace(/\D/g, "");
  if (code.length !== 6) return NextResponse.json({ error: "The code is 6 digits." }, { status: 400 });
  const r = await verifyCode(email, code);
  if (r === "ok") return NextResponse.json({ ok: true });
  const msg =
    r === "wrong" ? "That code isn't right. Check the email and try again." :
    r === "locked" ? "Too many tries. Ask for a new code." :
    "That code has expired. Ask for a new one.";
  return NextResponse.json({ error: msg }, { status: 400 });
}
