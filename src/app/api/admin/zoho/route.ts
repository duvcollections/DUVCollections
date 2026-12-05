import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/access";
import { pullZohoInbox, zohoDisconnect } from "@/lib/zoho-inbox";

/** POST { action: "check" | "disconnect" } from Admin → Support. */
export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Not authorised" }, { status: 403 });
  }
  const { action } = (await req.json().catch(() => ({}))) as { action?: string };
  try {
    if (action === "disconnect") {
      await zohoDisconnect();
      return NextResponse.json({ ok: true });
    }
    const r = await pullZohoInbox();
    return NextResponse.json({ ok: true, ...r });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
