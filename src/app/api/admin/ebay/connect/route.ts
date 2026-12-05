import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/access";
import { authorizeUrl } from "@/lib/ebay-sync";

/** Sends the account owner to eBay's consent screen. The "Agree" is theirs. */
export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return new NextResponse("Not authorised", { status: 403 });
  }
  const state = crypto.randomUUID();
  (await cookies()).set("ebay_oauth_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  const url = await authorizeUrl(state);
  if (!url) return NextResponse.redirect(new URL("/admin/ebay?e=keys", "https://duvcollections.com"));
  return NextResponse.redirect(url);
}
