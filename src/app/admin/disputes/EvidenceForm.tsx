"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const LABELS: Record<string, string> = {
  customer_name: "Customer name",
  customer_email_address: "Customer email",
  shipping_address: "Shipping address",
  billing_address: "Billing address",
  product_description: "What they bought",
  shipping_carrier: "Carrier",
  shipping_tracking_number: "Tracking number",
  shipping_date: "Ship date (YYYY-MM-DD)",
  uncategorized_text: "Your explanation",
};

export function EvidenceForm({ id, initial }: { id: string; initial: Record<string, string | undefined> }) {
  const router = useRouter();
  const [f, setF] = useState<Record<string, string>>(Object.fromEntries(Object.keys(LABELS).map((k) => [k, initial[k] ?? ""])));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!confirm("Submit this evidence to Stripe? You only get one submission per dispute.")) return;
        setBusy(true);
        const res = await fetch("/api/admin/disputes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, evidence: f }) });
        const d = await res.json().catch(() => ({}));
        setBusy(false);
        setMsg(res.ok ? { ok: true, text: "Submitted. Stripe will email you the outcome (usually 60–75 days)." } : { ok: false, text: d.error ?? "Failed." });
        if (res.ok) router.refresh();
      }}
      className="mt-4 grid gap-3 sm:grid-cols-2"
    >
      {Object.entries(LABELS).map(([k, l]) => (
        <label key={k} className={k.includes("address") || k === "product_description" || k === "uncategorized_text" ? "sm:col-span-2" : ""}>
          <span className="text-[12px] font-bold text-duv-muted">{l}</span>
          {k.includes("address") || k === "product_description" || k === "uncategorized_text" ? (
            <textarea value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} rows={k === "uncategorized_text" ? 5 : 3} className="mt-1 w-full rounded-xl border border-duv-line px-3 py-2 text-[13.5px]" />
          ) : (
            <input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="mt-1 w-full rounded-xl border border-duv-line px-3 py-2 text-[13.5px]" />
          )}
        </label>
      ))}
      <div className="sm:col-span-2">
        <button disabled={busy} className="btn btn-ink disabled:opacity-50">{busy ? "Submitting…" : "Submit evidence to Stripe"}</button>
        {msg && <p className={`mt-2 text-[13px] font-semibold ${msg.ok ? "text-duv-green-ink" : "text-flame-ink"}`}>{msg.text}</p>}
      </div>
    </form>
  );
}
