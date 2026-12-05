import type { Metadata } from "next";
import Link from "next/link";
import { HomeView } from "@/components/home/HomeView";
import { draftHome, nowMs } from "@/lib/site-content";
import { isAdmin } from "@/lib/access";

export const metadata: Metadata = { title: "Homepage preview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * The homepage as it will look once the draft is published.
 *
 * Staff only: Cloudflare Access guards /preview, and the page checks again
 * itself. `?at=` previews scheduled banners at a future moment.
 */
export default async function Preview({ searchParams }: { searchParams: Promise<{ at?: string }> }) {
  if (!(await isAdmin())) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-extrabold">Staff only</h1>
        <p className="mt-3 text-duv-muted">Sign in to preview homepage drafts.</p>
        <Link href="/staff" className="btn btn-ink mt-6">Staff sign-in</Link>
      </div>
    );
  }
  const { at } = await searchParams;
  const when = at && !Number.isNaN(Date.parse(at)) ? Date.parse(at) : nowMs();
  const { config, hasDraft } = await draftHome();

  return (
    <>
      <div className="sticky top-[64px] z-40 bg-gold px-4 py-2.5 text-center text-[13.5px] font-bold text-ink">
        Preview — {hasDraft ? "this draft is not live yet" : "no draft; this is the live homepage"}
        {at ? ` · as of ${new Date(when).toLocaleString("en-US", { timeZone: "America/Chicago" })}` : ""} ·{" "}
        <Link href="/admin/homepage" className="underline underline-offset-4">Back to the editor</Link>
      </div>
      <HomeView cfg={config} now={when} />
    </>
  );
}
