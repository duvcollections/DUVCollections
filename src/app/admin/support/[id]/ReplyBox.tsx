"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Status = "open" | "answered" | "closed";

export function ReplyBox({ id, status, customer, me }: { id: number; status: Status; customer: string; me: string }) {
  const router = useRouter();
  const [reply, setReply] = useState("");
  const [staffName, setStaffName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // The sign-off name is remembered per browser, so each staff member sets it once.
  useEffect(() => {
    try {
      const saved = localStorage.getItem("duv-staff-name");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a browser-only value
      if (saved) setStaffName(saved);
    } catch {}
  }, []);

  async function post(payload: Record<string, unknown>) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/support", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, ...payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      return true;
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    try {
      localStorage.setItem("duv-staff-name", staffName);
    } catch {}
    if (await post({ action: "reply", reply, staffName })) {
      setReply("");
      setMsg({ ok: true, text: `Sent to ${customer}.` });
      router.refresh();
    }
  }

  async function aiDraft() {
    if (reply.trim() && !confirm("Replace what you've written with an AI draft?")) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/support/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Couldn't draft.");
      setReply(d.draft);
      setMsg({ ok: true, text: "Draft ready — read it, edit anything, then send. It's never sent automatically." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(s: Status) {
    if (await post({ action: "status", status: s })) router.refresh();
  }

  const input =
    "w-full rounded-xl border border-duv-line bg-white px-3.5 py-2.5 text-[14.5px] focus:border-iris focus:outline-none";

  return (
    <form onSubmit={send} className="rounded-2xl border border-duv-line bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-extrabold tracking-tight">Reply</h2>
        <button type="button" onClick={aiDraft} disabled={busy} className="rounded-full bg-iris/10 px-3 py-1.5 text-[12.5px] font-bold text-iris hover:bg-iris/20 disabled:opacity-50">
          ✦ Draft a reply
        </button>
      </div>
      <p className="mt-1 text-[12.5px] text-duv-muted">
        Sent from support@duvcollections.com in DUV branding. Their reply goes to info@.
      </p>
      <label className="mt-4 block">
        <span className="sr-only">Your reply</span>
        <textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          rows={8}
          required
          placeholder={`Write to ${customer}…`}
          className={input}
        />
      </label>
      <label className="mt-3 block">
        <span className="text-[12px] font-bold text-duv-muted">Sign off as</span>
        <input
          value={staffName}
          onChange={(e) => setStaffName(e.target.value)}
          placeholder={me.split("@")[0]}
          className={`${input} mt-1`}
        />
      </label>
      <button type="submit" disabled={busy || reply.trim().length < 2} className="btn btn-ink mt-4 w-full justify-center disabled:opacity-50">
        {busy ? "Sending…" : "Send reply"}
      </button>
      {msg && (
        <p role="status" className={`mt-3 text-[13px] font-semibold ${msg.ok ? "text-duv-green-ink" : "text-flame-ink"}`}>
          {msg.text}
        </p>
      )}

      <div className="mt-5 border-t border-duv-line pt-4">
        <p className="text-[12px] font-bold text-duv-muted">Status</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["open", "answered", "closed"] as const).map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy || s === status}
              onClick={() => setStatus(s)}
              className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-bold ${
                s === status ? "border-ink bg-ink text-white" : "border-duv-line text-duv-muted hover:border-ink hover:text-ink"
              }`}
            >
              {s === "open" ? "Needs reply" : s === "answered" ? "Answered" : "Closed"}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
