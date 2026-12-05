import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { saveHome, discardDraft, normalize } from "@/lib/site-content";

/** Save the homepage draft, publish it, or throw the draft away. */
export async function POST(req: NextRequest) {
  let actor: string;
  try {
    actor = (await requireAdmin()).email;
  } catch (err) {
    return NextResponse.json({ error: err instanceof AccessError ? err.message : "Not authorised." }, { status: 403 });
  }
  let b: { action?: string; config?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  try {
    if (b.action === "discard") {
      await discardDraft();
      return NextResponse.json({ ok: true });
    }
    if (b.action !== "save" && b.action !== "publish") {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
    const cfg = normalize(b.config);
    // Links must stay on our own site or go to https. Anything else is refused.
    const bad = [cfg.hero.ctaHref, cfg.hero.cta2Href, ...cfg.sections.map((s) => (s.type === "banner" ? s.ctaHref : ""))]
      .filter(Boolean)
      .find((h) => !(h.startsWith("/") && !h.startsWith("//")) && !/^https:\/\//.test(h));
    if (bad) return NextResponse.json({ error: `"${bad}" isn't a valid link. Use /shop/... or https://...` }, { status: 400 });
    if (JSON.stringify(cfg).length > 200_000) return NextResponse.json({ error: "That's too much content." }, { status: 400 });
    await saveHome(cfg, actor, b.action === "publish");
    console.log(`[homepage] ${actor} ${b.action === "publish" ? "published" : "saved a draft"}`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[homepage] save failed:", err);
    return NextResponse.json({ error: "Couldn't save. Try again." }, { status: 500 });
  }
}
