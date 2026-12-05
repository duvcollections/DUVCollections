import { isAdmin } from "@/lib/access";
import { site } from "@/lib/site";
import { ImportPanel } from "./ImportPanel";
import { SyncNow } from "./SyncNow";
import { ebayStatus, syncLog } from "@/lib/ebay-sync";

export const metadata = { title: "eBay" };
export const dynamic = "force-dynamic";

export default async function EbayPage({ searchParams }: { searchParams: Promise<{ e?: string; connected?: string }> }) {
  if (!(await isAdmin())) return null;
  const { e, connected } = await searchParams;
  const [st, log] = await Promise.all([ebayStatus(), syncLog(40)]);
  const ERR: Record<string, string> = {
    keys: "eBay keys aren't set yet — see step 1 below.",
    declined: "eBay didn't grant access (the consent screen was cancelled).",
    state: "That connection attempt expired. Press Connect eBay again.",
    token: "eBay accepted, but swapping the code for a token failed. Check the RuName and try again.",
  };

  const seller = site.external.ebay.split("/str/")[1]?.split(/[/?]/)[0] ?? "";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-3xl font-extrabold tracking-[-0.02em]">eBay</h1>
        <p className="mt-2 max-w-[70ch] text-[14.5px] leading-relaxed text-duv-muted">
          Reads your live eBay listings and works out which ones correspond to products here.
          Matching is deliberately cautious — a listing pairs only when its title carries the
          SKU, or when the titles and prices both agree. Everything else is listed as unmatched
          for you to judge.
        </p>
      </header>

      <section className="rounded-2xl border border-duv-line bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-tight">Stock sync</h2>
            <p className="mt-1 max-w-[62ch] text-[13.5px] leading-relaxed text-duv-muted">
              A sale on eBay lowers stock here within the hour; a sale or stock change here updates the eBay listing straight
              away. Applies to the {st.mapped} products linked to an eBay listing.
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-[12.5px] font-bold ${st.connected ? "bg-duv-mint/35 text-duv-green-ink" : "bg-mist text-duv-muted"}`}>
            {st.connected ? "Connected" : st.configured ? "Keys set — not connected" : "Not set up"}
          </span>
        </div>
        {connected && <p className="mt-3 text-[13.5px] font-semibold text-duv-green-ink">eBay connected. The first sync runs within the hour, or press Sync now.</p>}
        {e && <p className="mt-3 text-[13.5px] font-semibold text-flame-ink">{ERR[e] ?? "Something went wrong."}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {st.configured && (
            <a href="/api/admin/ebay/connect" className={st.connected ? "rounded-full border border-duv-line px-4 py-2.5 text-[14px] font-bold" : "btn btn-ink"}>
              {st.connected ? "Reconnect eBay" : "Connect eBay"}
            </a>
          )}
          {st.connected && <SyncNow />}
        </div>
        <p className="mt-3 text-[12.5px] text-duv-faint-ink">
          Last eBay check: {st.lastPull ? new Date(st.lastPull).toLocaleString("en-US", { timeZone: "America/Chicago" }) : "never"}
          {st.lastError ? ` · Last error: ${st.lastError}` : ""}
        </p>
        <p className="mt-2 text-[12.5px] text-duv-faint-ink">
          Tip: in eBay Seller Hub turn on <strong>Out-of-stock control</strong> (Account → Site preferences), so a listing that hits 0 is
          hidden rather than ended, and comes back by itself when you restock.
        </p>
        {log.length > 0 && (
          <ul className="mt-4 max-h-72 divide-y divide-duv-line overflow-y-auto rounded-xl border border-duv-line text-[12.5px]">
            {log.map((l) => (
              <li key={l.id} className={`flex justify-between gap-3 px-3 py-2 ${l.ok ? "" : "text-flame-ink"}`}>
                <span className="truncate">{l.direction === "in" ? "eBay → site" : "site → eBay"} · {l.sku ?? l.item_id} · {l.detail}</span>
                <span className="shrink-0 text-duv-faint-ink">{l.created_at.slice(5, 16)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ImportPanel defaultSeller={seller} />

      <section className="rounded-2xl border border-duv-line bg-white shadow-card p-6">
        <h2 className="font-display text-[15px] font-extrabold tracking-tight">Before this works</h2>
        <ol className="mt-3 space-y-2 text-[13.5px] leading-relaxed text-duv-muted">
          <li>
            1. Create an application at{" "}
            <a
              href="https://developer.ebay.com/my/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-duv-violet underline underline-offset-2"
            >
              developer.ebay.com
            </a>{" "}
            and copy the production App ID and Cert ID.
          </li>
          <li>
            2. Add them as Worker secrets named <code className="font-mono">EBAY_CLIENT_ID</code>{" "}
            and <code className="font-mono">EBAY_CLIENT_SECRET</code>.
          </li>
          <li>
            3. For stock sync, also add <code className="font-mono">EBAY_RUNAME</code>: in the developer portal, under User Tokens →
            &ldquo;Get a Token from eBay via Your Application&rdquo;, add a redirect with the accept URL{" "}
            <code className="font-mono">https://duvcollections.com/api/admin/ebay/callback</code> and copy its RuName.
          </li>
          <li>4. Press Connect eBay above and click Agree on eBay&rsquo;s screen.</li>
        </ol>
      </section>
    </div>
  );
}
