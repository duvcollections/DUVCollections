import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/access";
import { exchangeCode } from "@/lib/ebay-sync";

/** eBay's "accept URL": swaps the one-time code for a long-lived refresh token. */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return new NextResponse("Not authorised", { status: 403 });
  }
  const back = (q: string) => NextResponse.redirect(new URL(`/admin/ebay?${q}`, req.url));
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const jar = await cookies();
  const expected = jar.get("ebay_oauth_state")?.value;
  jar.delete("ebay_oauth_state");
  if (!code) return back("e=declined");
  if (!state || state !== expected) return back("e=state");
  try {
    await exchangeCode(code);
    return back("connected=1");
  } catch (err) {
    console.error("[ebay] connect failed:", err);
    return back("e=token");
  }
}
