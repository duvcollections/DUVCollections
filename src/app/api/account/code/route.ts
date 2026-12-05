import { NextRequest, NextResponse } from "next/server";
import { issueCode, normalizeEmail, EMAIL_RE } from "@/lib/account";
import { sendLoginCode } from "@/lib/email";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { email?: string };
  const email = normalizeEmail(String(b.email ?? ""));
  if (!EMAIL_RE.test(email) || email.length > 200) return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  const code = await issueCode(email);
  // Same answer whether or not we just sent one, so the form can't be used to
  // flood an inbox and doesn't reveal anything.
  if (code) {
    const sent = await sendLoginCode({ to: email, code });
    if (!sent.ok) {
      console.error(`[account] code email failed: ${sent.error}`);
      return NextResponse.json({ error: "We couldn't send the email. Try again in a minute." }, { status: 502 });
    }
  }
  return NextResponse.json({ ok: true });
}
