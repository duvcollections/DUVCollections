import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/access";
import { zohoAuthorizeUrl } from "@/lib/zoho-inbox";

/** Sends staff to Zoho's consent screen. Sign in there as info@ and press Accept. */
export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return new NextResponse("Not authorised", { status: 403 });
  }
  const state = crypto.randomUUID();
  (await cookies()).set("zoho_oauth_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  const url = await zohoAuthorizeUrl(state);
  if (!url) return NextResponse.redirect(new URL("/admin/support?zoho=keys", "https://duvcollections.com"));
  return NextResponse.redirect(url);
}
