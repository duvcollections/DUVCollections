import type { Metadata } from "next";
import Link from "next/link";
import { traffic, backupStatus } from "@/lib/cf-analytics";
import { listOrders } from "@/lib/orders-admin";
import { money } from "@/lib/site";
import { nowMs } from "@/lib/home-config";

export const metadata: Metadata = { title: "Analytics" };

const WINDOWS = [7, 30, 90];

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <li className="py-1.5">
      <div className="flex justify-between gap-3 text-[13px]">
        <span className="truncate">{label}</span>
        <span className="shrink-0 font-semibold tabular-nums">{value.toLocaleString()}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-mist">
        <div className="h-full rounded-full bg-iris" style={{ width: `${max ? Math.max(2, (value / max) * 100) : 0}%` }} />
      </div>
    </li>
  );
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const { d } = await searchParams;
  const days = WINDOWS.includes(Number(d)) ? Number(d) : 30;
  const [t, orders, backup] = await Promise.all([traffic(days), listOrders(100).catch(() => []), backupStatus()]);
  const since = nowMs() / 1000 - days * 86400;
  const recent = orders.filter((o) => o.created >= since && o.status !== "unpaid");
  const revenue = recent.reduce((s, o) => s + o.total, 0);
  const ok = !("error" in t);
  const conversion = ok && t.visits ? (recent.length / t.visits) * 100 : null;
  const maxDay = ok ? Math.max(1, ...t.byDay.map((x) => x.visits)) : 1;

  const card = "rounded-2xl border border-duv-line bg-white p-5 shadow-card";
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Analytics</h1>
          <p className="mt-1 text-[14px] text-duv-muted">
            Cookieless Cloudflare Web Analytics — counted only for visitors who said yes to the banner.
          </p>
        </div>
        <nav className="flex gap-1 rounded-full border border-duv-line bg-white p-1">
          {WINDOWS.map((w) => (
            <Link key={w} href={`/admin/analytics?d=${w}`} aria-current={w === days ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold ${w === days ? "bg-ink text-white" : "text-duv-muted"}`}>
              {w} days
            </Link>
          ))}
        </nav>
      </div>

      {!ok ? (
        <p className={`${card} mt-6 text-[14px] text-duv-muted`}>Couldn&rsquo;t load visitor numbers: {t.error}</p>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Visits", t.visits.toLocaleString()],
              ["Page views", t.pageviews.toLocaleString()],
              ["Orders", `${recent.length} · ${money(revenue)}`],
              ["Conversion", conversion === null ? "—" : `${conversion.toFixed(1)}%`],
            ].map(([k, v]) => (
              <div key={k} className={card}>
                <p className="text-[12.5px] font-semibold text-duv-muted">{k}</p>
                <p className="mt-2 font-display text-[24px] font-extrabold tabular-nums">{v}</p>
              </div>
            ))}
          </div>

          <section className={`${card} mt-4`}>
            <h2 className="font-display text-[15px] font-extrabold">Visits per day</h2>
            {t.byDay.length === 0 ? (
              <p className="mt-3 text-[13.5px] text-duv-muted">No visits recorded yet. Numbers appear once visitors accept analytics.</p>
            ) : (
              <div className="mt-4 flex h-40 items-end gap-[3px]" role="img" aria-label={`Visits per day over ${days} days`}>
                {t.byDay.map((x) => (
                  <div key={x.date} title={`${x.date}: ${x.visits} visits`} className="flex-1 rounded-t bg-iris/80 hover:bg-flame" style={{ height: `${Math.max(2, (x.visits / maxDay) * 100)}%` }} />
                ))}
              </div>
            )}
          </section>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className={card}>
              <h2 className="font-display text-[15px] font-extrabold">Top pages</h2>
              <ul className="mt-2">{t.topPages.map((p) => <Bar key={p.path} label={p.path} value={p.views} max={t.topPages[0]?.views ?? 1} />)}</ul>
            </section>
            <section className={card}>
              <h2 className="font-display text-[15px] font-extrabold">Where visitors come from</h2>
              <ul className="mt-2">{t.sources.map((s) => <Bar key={s.host} label={s.host} value={s.visits} max={t.sources[0]?.visits ?? 1} />)}</ul>
            </section>
            <section className={card}>
              <h2 className="font-display text-[15px] font-extrabold">Devices</h2>
              <ul className="mt-2">{t.devices.map((s) => <Bar key={s.type} label={s.type} value={s.visits} max={t.devices[0]?.visits ?? 1} />)}</ul>
            </section>
            <section className={card}>
              <h2 className="font-display text-[15px] font-extrabold">Countries</h2>
              <ul className="mt-2">{t.countries.map((s) => <Bar key={s.name} label={s.name} value={s.visits} max={t.countries[0]?.visits ?? 1} />)}</ul>
            </section>
          </div>
        </>
      )}

      <section className={`${card} mt-6`}>
        <h2 className="font-display text-[15px] font-extrabold">Database backups</h2>
        {"error" in backup ? (
          <p className="mt-2 text-[13.5px] text-duv-muted">Status unavailable: {backup.error}</p>
        ) : (
          <p className="mt-2 text-[13.5px] leading-relaxed text-duv-muted">
            <span className="font-bold text-duv-green-ink">Protected.</span> Products, orders data, reviews, blog and settings can be
            restored to <strong className="text-ink">any minute in the last 30 days</strong> (Cloudflare D1 Time Travel, always on).
            Latest restore point: <code className="text-[12px]">{backup.bookmark.slice(0, 24)}…</code>. Payments themselves live in
            Stripe and aren&rsquo;t affected by a database restore.
          </p>
        )}
      </section>
    </>
  );
}
