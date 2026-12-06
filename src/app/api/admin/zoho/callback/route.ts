import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/access";
import { pullZohoInbox, WrongMailbox, zohoExchangeCode } from "@/lib/zoho-inbox";

/** Zoho's redirect after "Accept": swaps the one-time code for a refresh token. */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return new NextResponse("Not authorised", { status: 403 });
  }
  const back = (q: string) => NextResponse.redirect(new URL(`/admin/support?${q}`, req.url));
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const jar = await cookies();
  const expected = jar.get("zoho_oauth_state")?.value;
  jar.delete("zoho_oauth_state");
  if (!code) return back("zoho=declined");
  if (!state || state !== expected) return back("zoho=state");
  try {
    const mailbox = await zohoExchangeCode(code);
    await pullZohoInbox().catch(() => null);
    return back(`zoho=connected&mb=${encodeURIComponent(mailbox)}`);
  } catch (err) {
    if (err instanceof WrongMailbox) return back(`zoho=wrongbox&mb=${encodeURIComponent(err.mailbox)}`);
    console.error("[zoho] connect failed:", err);
    return back("zoho=token");
  }
}
