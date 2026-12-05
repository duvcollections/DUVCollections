"use client";

import { useState } from "react";

/** "Email me when it's back" — shown instead of Add to cart on sold-out products. */
export function StockAlert({ sku }: { sku: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    setState("busy");
    setErr(null);
    try {
      const res = await fetch("/api/stock-alert", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sku, email }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Couldn't sign you up.");
      setState("done");
    } catch (e) {
      setErr((e as Error).message);
      setState("idle");
    }
  }
  if (state === "done") {
    return (
      <p className="rounded-[20px] bg-lime px-5 py-4 text-[14.5px] font-semibold text-ink">
        Done — we&rsquo;ll email you once when it&rsquo;s back in stock. Nothing else.
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="rounded-[20px] bg-white p-4 ring-1 ring-ink/8">
      <label htmlFor={`alert-${sku}`} className="text-[14px] font-bold text-ink">
        Sold out — get an email when it&rsquo;s back
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id={`alert-${sku}`}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="min-w-0 flex-1 rounded-full border-0 bg-mist px-4 py-3 text-[15px] ring-1 ring-ink/8 focus:bg-white focus:ring-2 focus:ring-iris focus:outline-none"
        />
        <button type="submit" disabled={state === "busy"} className="btn btn-ink disabled:opacity-50">
          {state === "busy" ? "…" : "Notify me"}
        </button>
      </div>
      {err && <p role="alert" className="mt-2 text-[13px] font-semibold text-flame-ink">{err}</p>}
      <p className="mt-2 text-[12px] text-duv-faint-ink">One email, about this product only. We don&rsquo;t add you to any list.</p>
    </form>
  );
}
