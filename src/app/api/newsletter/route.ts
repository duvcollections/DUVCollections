import { NextRequest, NextResponse } from "next/server";
import { subscribe } from "@/lib/newsletter";
import { sendNewsletterWelcome } from "@/lib/email";
import { EMAIL_RE, normalizeEmail } from "@/lib/account";

/** Newsletter signup. Requires the explicit consent box; records when and where. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; consent?: boolean; source?: string; website?: string };
  if (b.website) return NextResponse.json({ ok: true }); // honeypot
  const email = normalizeEmail(String(b.email ?? ""));
  if (!EMAIL_RE.test(email) || email.length > 200) return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  if (b.consent !== true) return NextResponse.json({ error: "Please tick the box to agree to receive emails." }, { status: 400 });
  const source = String(b.source ?? "footer").replace(/[^a-z0-9-]/gi, "").slice(0, 30) || "footer";
  const { token, isNew } = await subscribe(email, source);
  if (isNew) {
    const sent = await sendNewsletterWelcome({ to: email, token });
    if (!sent.ok) console.error(`[newsletter] welcome failed: ${sent.error}`);
  }
  return NextResponse.json({ ok: true });
}
