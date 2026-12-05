import type { Metadata } from "next";
import Link from "next/link";
import { campaigns, subscribers } from "@/lib/newsletter";
import { CampaignEditor } from "./CampaignEditor";

export const metadata: Metadata = { title: "Newsletter" };

export default async function NewsletterAdmin({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const [all, list] = await Promise.all([subscribers("all"), campaigns()]);
  const active = all.filter((s) => s.status === "subscribed");
  const editing = c === "new" ? null : list.find((x) => String(x.id) === c) ?? null;
  const showEditor = c === "new" || editing;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Newsletter</h1>
          <p className="mt-1 text-[14px] text-duv-muted">
            {active.length} subscriber{active.length === 1 ? "" : "s"} · {all.length - active.length} unsubscribed. Everyone here ticked the consent box.
          </p>
        </div>
        <Link href="/admin/newsletter?c=new" className="btn btn-ink">New campaign</Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          {showEditor ? (
            <>
              <Link href="/admin/newsletter" className="text-[13px] font-bold text-duv-violet underline underline-offset-4">← All campaigns</Link>
              <div className="mt-3">
                <CampaignEditor key={c} campaign={editing} subscriberCount={active.length} />
              </div>
            </>
          ) : list.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-duv-line bg-white px-6 py-12 text-center text-[14px] text-duv-muted">No campaigns yet.</p>
          ) : (
            <ul className="divide-y divide-duv-line overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
              {list.map((x) => (
                <li key={x.id}>
                  <Link href={`/admin/newsletter?c=${x.id}`} className="flex items-center gap-3 px-5 py-4 hover:bg-duv-shell">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{x.subject}</span>
                      <span className="text-[12.5px] text-duv-muted">
                        {x.status === "sent" ? `Sent ${x.sentAt?.slice(0, 10)} to ${x.sentCount}` : "Draft"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <section className="rounded-2xl border border-duv-line bg-white p-5 shadow-card">
          <h2 className="font-display text-lg font-extrabold">Subscribers</h2>
          {all.length === 0 ? (
            <p className="mt-2 text-[13.5px] text-duv-muted">Nobody yet. The signup box is in the site footer.</p>
          ) : (
            <ul className="mt-3 max-h-[28rem] divide-y divide-duv-line overflow-y-auto text-[13px]">
              {all.map((s) => (
                <li key={s.email} className="flex items-center justify-between gap-3 py-2">
                  <span className="truncate">{s.email}</span>
                  <span className={`shrink-0 text-[11.5px] font-bold ${s.status === "subscribed" ? "text-duv-green-ink" : "text-duv-faint-ink"}`}>
                    {s.status === "subscribed" ? `Joined ${s.consentAt.slice(0, 10)}` : "Unsubscribed"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
