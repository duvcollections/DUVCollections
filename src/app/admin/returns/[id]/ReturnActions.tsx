"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ReturnActions({ id, status, weCover }: { id: number; status: string; weCover: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function act(action: string) {
    if (action === "approve" && !confirm(`Buy a prepaid return label and email it to the customer? ${weCover ? "We pay for it (damaged/wrong item)." : "Its cost comes off their refund."}`)) return;
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/returns", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action, note }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: d.error ?? "Failed." });
    setMsg({ ok: true, text: d.message ?? "Done." });
    router.refresh();
  }
  return (
    <div className="space-y-3 rounded-2xl border border-duv-line bg-white p-5 shadow-card">
      {status === "requested" && (
        <>
          <label className="block">
            <span className="text-[12px] font-bold text-duv-muted">Note to the customer (optional when approving, required to reject)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="mt-1 w-full rounded-xl border border-duv-line px-3.5 py-2.5 text-[14px] focus:border-iris focus:outline-none" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => act("approve")} className="btn btn-ink disabled:opacity-50">{busy ? "Working…" : "Approve & send label"}</button>
            <button type="button" disabled={busy} onClick={() => act("reject")} className="rounded-full border border-duv-line px-4 py-2.5 text-[14px] font-bold hover:border-flame hover:text-flame-ink disabled:opacity-50">Reject</button>
          </div>
        </>
      )}
      {status === "approved" && (
        <button type="button" disabled={busy} onClick={() => act("received")} className="btn btn-ink disabled:opacity-50">Mark parcel received</button>
      )}
      {status === "received" && (
        <button type="button" disabled={busy} onClick={() => act("refunded")} className="btn btn-ink disabled:opacity-50">Mark refunded</button>
      )}
      {msg && <p role="status" className={`text-[13px] font-semibold ${msg.ok ? "text-duv-green-ink" : "text-flame-ink"}`}>{msg.text}</p>}
    </div>
  );
}
