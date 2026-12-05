import { NextRequest, NextResponse } from "next/server";
import { unsubscribeByToken } from "@/lib/newsletter";

/** Mail apps' one-click unsubscribe (RFC 8058) posts here. */
export async function POST(req: NextRequest) {
  const t = req.nextUrl.searchParams.get("t") ?? "";
  const email = await unsubscribeByToken(t);
  if (email) console.log(`[newsletter] one-click unsubscribe`);
  return new NextResponse(null, { status: 200 });
}

/** The link in the email footer. Unsubscribes immediately, then shows a confirmation. */
export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get("t") ?? "";
  const email = await unsubscribeByToken(t);
  const url = new URL(email ? "/unsubscribed" : "/unsubscribed?error=1", req.url);
  return NextResponse.redirect(url, 303);
}
