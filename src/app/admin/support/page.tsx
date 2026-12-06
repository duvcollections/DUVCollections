import type { Metadata } from "next";
import Link from "next/link";
import { listThreads, ticketRef, when, type ThreadStatus } from "@/lib/support";
import { zohoStatus } from "@/lib/zoho-inbox";
import ZohoInboxCard from "./ZohoInboxCard";

export const metadata: Metadata = { title: "Support" };

const TABS: { id: ThreadStatus | "all"; label: string }[] = [
  { id: "open", label: "Needs reply" },
  { id: "answered", label: "Answered" },
  { id: "closed", label: "Closed" },
  { id: "all", label: "All" },
];

const TONE: Record<ThreadStatus, string> = {
  open: "bg-flame/15 text-flame-ink",
  answered: "bg-iris/12 text-iris",
  closed: "bg-mist text-duv-muted",
};
const LABEL: Record<ThreadStatus, string> = { open: "Needs reply", answered: "Answered", closed: "Closed" };

const NOTICE: Record<string, string> = {
  connected: "Connected. New emails to info@ will appear here.",
  declined: "Zoho connection was cancelled.",
  state: "That sign-in link expired. Press Connect Zoho again.",
  token: "Zoho didn't accept the connection. Press Connect Zoho again.",
  keys: "The Zoho API key isn't set up yet.",
  wrongbox: "That Zoho login wasn't info@, so nothing was connected. Sign out of Zoho, sign in as info@, then press Connect Zoho again.",
};

export default async function SupportInbox({ searchParams }: { searchParams: Promise<{ s?: string; zoho?: string }> }) {
  const { s, zoho } = await searchParams;
  const inbox = await zohoStatus().catch(() => null);
  const tab = (TABS.find((t) => t.id === s)?.id ?? "open") as ThreadStatus | "all";
  const threads = await listThreads(tab);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Support</h1>
          <p className="mt-1 text-[14px] text-duv-muted">
            Messages from the support form and emails to info@. Reply here and the customer gets a branded email.
          </p>
        </div>
      </div>

      {inbox && (
        <ZohoInboxCard
          configured={inbox.configured}
          connected={inbox.connected}
          mailbox={inbox.mailbox}
          lastCheck={inbox.lastCheck}
          lastError={inbox.lastError}
          notice={zoho ? (NOTICE[zoho] ?? null) : null}
        />
      )}

      <nav aria-label="Filter conversations" className="mt-6 flex gap-1 overflow-x-auto rounded-full border border-duv-line bg-white p-1 sm:inline-flex">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/admin/support?s=${t.id}`}
            aria-current={t.id === tab ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[13px] font-bold ${
              t.id === tab ? "bg-ink text-white" : "text-duv-muted hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {threads.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-duv-line bg-white px-6 py-14 text-center">
          <p className="font-display text-lg font-extrabold">Nothing here</p>
          <p className="mt-1 text-[14px] text-duv-muted">
            {tab === "open" ? "Every conversation has an answer. Nice." : "No conversations in this view yet."}
          </p>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-duv-line overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
          {threads.map((t) => (
            <li key={t.id}>
              <Link href={`/admin/support/${t.id}`} className="flex items-start gap-4 px-4 py-4 hover:bg-duv-shell sm:px-6">
                <span
                  aria-hidden
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-iris/12 font-display text-[15px] font-extrabold text-iris"
                >
                  {(t.name || t.email).slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="truncate text-[14.5px] font-bold">{t.name || t.email}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TONE[t.status]}`}>{LABEL[t.status]}</span>
                    <span className="font-mono text-[11.5px] text-duv-faint-ink">{ticketRef(t)}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[13.5px] font-semibold text-duv-plum">{t.subject}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-duv-muted">
                    {t.lastDirection === "out" ? "You: " : ""}
                    {t.preview}
                  </span>
                </span>
                <span className="shrink-0 text-right text-[12px] text-duv-faint-ink">
                  {when(t.updatedAt)}
                  <span className="mt-1 block">{t.count} msg</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
