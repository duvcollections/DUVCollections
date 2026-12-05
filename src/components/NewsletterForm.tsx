"use client";

import { useState } from "react";

/** Footer signup. The consent box is unticked by default and required. */
export function NewsletterForm({ source = "footer" }: { source?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);
  if (state === "done") {
    return <p className="rounded-2xl bg-lime px-4 py-3 text-[14px] font-bold text-ink">You&rsquo;re in — check your inbox for a welcome email.</p>;
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setState("busy");
        setErr(null);
        const res = await fetch("/api/newsletter", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: f.get("email"), consent: f.get("consent") === "on", source, website: f.get("website") }),
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErr(d.error ?? "Couldn't sign you up.");
          setState("idle");
        } else setState("done");
      }}
    >
      <label htmlFor="nl-email" className="text-[14px] font-bold text-white">New arrivals, restocks &amp; deals</label>
      <div className="mt-2 flex gap-2">
        <input id="nl-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com"
          className="min-w-0 flex-1 rounded-full border-0 bg-white/10 px-4 py-2.5 text-[14.5px] text-white ring-1 ring-white/15 placeholder:text-white/40 focus:ring-2 focus:ring-lime focus:outline-none" />
        <button type="submit" disabled={state === "busy"} className="rounded-full bg-lime px-4 py-2.5 text-[13.5px] font-bold text-ink disabled:opacity-50">
          {state === "busy" ? "…" : "Join"}
        </button>
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="mt-2.5 flex items-start gap-2 text-[12.5px] leading-snug text-white/70">
        <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 accent-[#d4ff4a]" />
        <span>Yes, email me about new products and offers. A few a month at most; unsubscribe anytime.</span>
      </label>
      {err && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#ff8fa3]">{err}</p>}
    </form>
  );
}
