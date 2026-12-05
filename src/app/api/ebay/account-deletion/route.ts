import { NextRequest, NextResponse } from "next/server";
import { secret } from "@/lib/stripe";

/**
 * eBay "Marketplace Account Deletion" notifications (required for every
 * production keyset). GET answers eBay's endpoint challenge; POST receives a
 * notice that an eBay member closed their account. We keep no eBay member
 * personal data (only eBay order and line-item ids for stock sync), so there
 * is nothing to erase: we just acknowledge it.
 */
const ENDPOINT = "https://duvcollections.com/api/ebay/account-deletion";

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("challenge_code");
  const token = await secret("EBAY_VERIFICATION_TOKEN").catch(() => "");
  if (!code || !token) return new NextResponse("Not found", { status: 404 });
  return NextResponse.json({ challengeResponse: await sha256Hex(code + token + ENDPOINT) });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { notification?: { notificationId?: string } } | null;
  console.log("[ebay] account deletion notice", body?.notification?.notificationId ?? "(unparsed)");
  return new NextResponse(null, { status: 204 });
}
