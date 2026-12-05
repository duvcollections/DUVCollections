"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Admin → Reviews: pull new eBay feedback, or publish all waiting eBay reviews. */
export function EbayReviewsBar({ pending, total }: { pending: number; total: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function run(action?: string) {
    setBusy(action ?? "import");
    setMsg(null);
    try {
      const res = await fetch("/api/admin/ebay/feedback", { method: "POST", body: JSON.stringify(action ? { action } : {}) });
      const j = (await res.json()) as { imported?: number; approved?: number; error?: string };
      setMsg(
        j.error
          ? `Couldn't do that: ${j.error}`
          : action
            ? `${j.approved} eBay review${j.approved === 1 ? "" : "s"} published.`
            : `${j.imported} new eBay review${j.imported === 1 ? "" : "s"} added for approval.`,
      );
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mt-6 flex flex-col gap-3 rounded-2xl border border-duv-line bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div>
        <p className="text-[14px] font-bold">eBay feedback</p>
        <p className="mt-0.5 text-[13px] text-duv-muted">
          {total} imported from eBay{pending ? `, ${pending} waiting` : ""}. New feedback is checked nightly. Approve or reject on
          content (spam, personal details), not on rating; hiding honest negative reviews isn&rsquo;t allowed.
        </p>
        {msg && <p role="status" className="mt-1 text-[13px] font-semibold text-iris">{msg}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <button type="button" onClick={() => run()} disabled={!!busy}
          className="rounded-full border border-duv-line px-4 py-2 text-[13px] font-bold hover:bg-duv-shell disabled:opacity-60">
          {busy === "import" ? "Checking…" : "Check eBay now"}
        </button>
        {pending > 0 && (
          <button type="button" onClick={() => run("approve-all")} disabled={!!busy}
            className="rounded-full bg-ink px-4 py-2 text-[13px] font-bold text-white hover:bg-ink/90 disabled:opacity-60">
            {busy === "approve-all" ? "Publishing…" : `Publish all ${pending} from eBay`}
          </button>
        )}
      </div>
    </section>
  );
}
