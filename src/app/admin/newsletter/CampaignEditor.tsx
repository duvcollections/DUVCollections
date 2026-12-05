"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type C = { id: number; subject: string; preheader: string; body: string; status: "draft" | "sent" } | null;

export function CampaignEditor({ campaign, subscriberCount }: { campaign: C; subscriberCount: number }) {
  const router = useRouter();
  const [f, setF] = useState({ subject: campaign?.subject ?? "", preheader: campaign?.preheader ?? "", body: campaign?.body ?? "" });
  const [id, setId] = useState(campaign?.id ?? 0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const sent = campaign?.status === "sent";

  async function go(action: "save" | "test" | "send") {
    if (action === "send" && !confirm(`Send "${f.subject}" to ${subscriberCount} subscriber${subscriberCount === 1 ? "" : "s"} now? This can't be undone.`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/newsletter", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, id, ...f }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Something went wrong.");
      if (d.id) setId(d.id);
      setMsg({ ok: true, text: d.message ?? "Saved." });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-xl border border-duv-line bg-white px-3.5 py-2.5 text-[14px] focus:border-iris focus:outline-none disabled:bg-mist";
  return (
    <div className="space-y-4 rounded-2xl border border-duv-line bg-white p-5 shadow-card">
      <label className="block">
        <span className="text-[12px] font-bold text-duv-muted">Subject</span>
        <input disabled={sent} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} className={`${input} mt-1 font-bold`} />
      </label>
      <label className="block">
        <span className="text-[12px] font-bold text-duv-muted">Preview line (shown next to the subject in inboxes)</span>
        <input disabled={sent} value={f.preheader} onChange={(e) => setF({ ...f, preheader: e.target.value })} className={`${input} mt-1`} />
      </label>
      <label className="block">
        <span className="text-[12px] font-bold text-duv-muted">Message</span>
        <textarea disabled={sent} rows={14} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className={`${input} mt-1 font-mono text-[13px]`} />
      </label>
      <p className="text-[12px] text-duv-faint-ink">
        Same formatting as the blog: <code>## Heading</code>, <code>- list</code>, <code>**bold**</code>, <code>[link](/sale)</code>. An unsubscribe link and your business address are added automatically.
      </p>
      {!sent && (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => go("save")} className="rounded-full border border-duv-line px-4 py-2.5 text-[14px] font-bold hover:border-ink disabled:opacity-50">Save draft</button>
          <button type="button" disabled={busy} onClick={() => go("test")} className="rounded-full border border-ink px-4 py-2.5 text-[14px] font-bold hover:bg-ink hover:text-white disabled:opacity-50">Send me a test</button>
          <button type="button" disabled={busy || subscriberCount === 0} onClick={() => go("send")} className="btn btn-ink disabled:opacity-50">
            Send to {subscriberCount} subscriber{subscriberCount === 1 ? "" : "s"}
          </button>
        </div>
      )}
      {msg && <p role="status" className={`text-[13px] font-semibold ${msg.ok ? "text-duv-green-ink" : "text-flame-ink"}`}>{msg.text}</p>}
    </div>
  );
}
