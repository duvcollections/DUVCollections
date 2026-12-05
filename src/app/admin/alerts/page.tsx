import type { Metadata } from "next";
import Link from "next/link";
import { openAlerts, recentAlerts } from "@/lib/monitor";
import { getDb } from "@/lib/db";
import { ResolveButton } from "./ResolveButton";

export const metadata: Metadata = { title: "Alerts" };

const TONE = { urgent: "bg-flame text-white", warn: "bg-gold/40 text-ink", info: "bg-iris/12 text-iris" } as const;

export default async function AlertsPage() {
  const [open, recent, db] = await Promise.all([openAlerts(), recentAlerts(40), getDb()]);
  const last = await db?.prepare("SELECT value FROM ops_state WHERE key = 'cron-last-run'").first<{ value: string }>().catch(() => null);
  const resolved = recent.filter((a) => a.resolvedAt);
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Alerts</h1>
      <p className="mt-1 text-[14px] text-duv-muted">
        The store checks itself every hour: missed payments (repaired automatically), orders waiting to ship, the payment
        webhook and email authentication. Urgent issues are also emailed to info@, and a summary arrives each morning.
      </p>
      <p className="mt-2 text-[12.5px] text-duv-faint-ink">
        Last check: {last?.value ? new Date(last.value).toLocaleString("en-US", { timeZone: "America/Chicago" }) : "not yet run"}
      </p>

      <h2 className="mt-8 font-display text-xl font-extrabold">Open ({open.length})</h2>
      {open.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-duv-line bg-white px-5 py-8 text-center text-[14px] text-duv-muted shadow-card">All clear.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {open.map((a) => (
            <li key={a.id} className="rounded-2xl border border-duv-line bg-white p-5 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${TONE[a.severity]}`}>{a.severity}</span>
                  <p className="mt-2 font-bold">{a.title}</p>
                  {a.detail && <p className="mt-1 text-[13.5px] text-duv-muted">{a.detail}</p>}
                  <p className="mt-2 text-[12px] text-duv-faint-ink">Raised {a.createdAt.slice(0, 16)} UTC</p>
                </div>
                <div className="flex gap-2">
                  {a.link && <Link href={a.link} className="rounded-full bg-ink px-3.5 py-1.5 text-[12.5px] font-bold text-white">Open</Link>}
                  <ResolveButton id={a.id} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {resolved.length > 0 && (
        <>
          <h2 className="mt-10 font-display text-xl font-extrabold">Recently resolved</h2>
          <ul className="mt-3 divide-y divide-duv-line rounded-2xl border border-duv-line bg-white text-[13.5px] shadow-card">
            {resolved.map((a) => (
              <li key={a.id} className="flex justify-between gap-3 px-5 py-3">
                <span className="truncate">{a.title}</span>
                <span className="shrink-0 text-duv-faint-ink">{a.resolvedAt?.slice(0, 10)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
