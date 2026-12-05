"use client";

import { useState } from "react";

const REASONS: [string, string][] = [
  ["damaged", "Arrived damaged or faulty"],
  ["wrong", "Wrong item sent"],
  ["changed", "Changed my mind"],
  ["fit", "Doesn't fit or work for me"],
  ["other", "Something else"],
];

export function ReturnForm({ t, items }: { t: string; items: { title: string; qty: number }[] }) {
  const [qty, setQty] = useState<number[]>(items.map(() => 0));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (done) {
    return (
      <div className="rounded-[24px] bg-lime p-6">
        <p className="font-display text-xl font-extrabold">Return R-{done} requested</p>
        <p className="mt-1 text-[14.5px] text-ink/80">We&rsquo;ve emailed you a copy. You&rsquo;ll get a prepaid label within one business day — please wait for it before sending anything.</p>
      </div>
    );
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        const res = await fetch("/api/returns", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            t,
            reason,
            details: new FormData(e.currentTarget).get("details"),
            items: items.map((it, i) => ({ title: it.title, qty: qty[i] })).filter((x) => x.qty > 0),
          }),
        });
        const d = await res.json().catch(() => ({}));
        setBusy(false);
        if (!res.ok) setErr(d.error ?? "Couldn't send the request.");
        else setDone(d.id);
      }}
      className="space-y-6 rounded-[24px] bg-white p-6 ring-1 ring-ink/8"
    >
      <fieldset>
        <legend className="font-display text-[18px] font-extrabold">What are you sending back?</legend>
        <ul className="mt-3 space-y-2">
          {items.map((it, i) => (
            <li key={it.title} className="flex items-center justify-between gap-4 rounded-2xl bg-mist px-4 py-3">
              <span className="text-[14.5px]">{it.title}</span>
              <select
                aria-label={`How many of ${it.title}`}
                value={qty[i]}
                onChange={(e) => setQty(qty.map((q, j) => (j === i ? Number(e.target.value) : q)))}
                className="rounded-full border-0 bg-white px-3 py-1.5 text-[14px] font-bold ring-1 ring-ink/10"
              >
                {Array.from({ length: it.qty + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset>
        <legend className="font-display text-[18px] font-extrabold">Why?</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {REASONS.map(([v, l]) => (
            <label key={v} className={`flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 ring-1 ${reason === v ? "bg-iris/10 ring-iris" : "bg-mist ring-transparent"}`}>
              <input type="radio" name="reason" value={v} checked={reason === v} onChange={() => setReason(v)} className="accent-[#6246ff]" required />
              <span className="text-[14px]">{l}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-[12.5px] text-duv-muted">
          {reason === "damaged" || reason === "wrong"
            ? "Our mistake — the return label is free."
            : reason
              ? "Per our returns policy, the label cost is taken off your refund."
              : ""}
        </p>
      </fieldset>
      <label className="block">
        <span className="font-display text-[18px] font-extrabold">Anything we should know?</span>
        <textarea name="details" rows={3} maxLength={2000} className="mt-2 w-full rounded-[16px] border-0 bg-mist px-4 py-3 text-[15px] ring-1 ring-ink/8 focus:bg-white focus:ring-2 focus:ring-iris focus:outline-none"
          placeholder={reason === "damaged" ? "What's damaged? A photo helps — reply to our email with it." : "Optional"} />
      </label>
      {err && <p role="alert" className="text-[13.5px] font-semibold text-flame-ink">{err}</p>}
      <button type="submit" disabled={busy || !reason || qty.every((q) => q === 0)} className="btn btn-ink disabled:opacity-50">
        {busy ? "Sending…" : "Request return"}
      </button>
    </form>
  );
}
