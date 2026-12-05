"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  configured: boolean;
  connected: boolean;
  mailbox: string | null;
  lastCheck: string | null;
  lastError: string | null;
  notice: string | null;
};

/** Shows whether info@ (Zoho) is feeding this inbox, with Connect / Check now. */
export default function ZohoInboxCard(p: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(p.notice);

  async function check() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/zoho", { method: "POST", body: JSON.stringify({ action: "check" }) });
      const j = (await res.json()) as { imported?: number; error?: string };
      setMsg(j.error ? `Couldn't check: ${j.error}` : j.imported ? `${j.imported} new email${j.imported === 1 ? "" : "s"} added.` : "No new emails.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const ok = p.connected && !p.lastError;
  return (
    <section
      aria-label="Email inbox connection"
      className="mt-6 flex flex-col gap-3 rounded-2xl border border-duv-line bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-6"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden
          className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${ok ? "bg-[#0b6331]" : p.connected ? "bg-flame" : "bg-duv-faint-ink"}`}
        />
        <div className="min-w-0">
          <p className="text-[14px] font-bold">
            {p.connected ? `Emails to ${p.mailbox || "info@"} come in here` : "Bring info@ emails into this inbox"}
          </p>
          <p className="mt-0.5 text-[13px] text-duv-muted">
            {p.connected
              ? p.lastError
                ? `Last check failed: ${p.lastError}`
                : `Checked every 10 minutes${p.lastCheck ? ` · last ${new Date(p.lastCheck).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" })}` : ""}. Zoho keeps every email; nothing there is changed.`
              : p.configured
                ? "Connect once, signed in to Zoho as info@. Read-only: nothing in Zoho is moved or deleted."
                : "Waiting for the Zoho API key to be added."}
          </p>
          {msg && (
            <p role="status" className="mt-1 text-[13px] font-semibold text-iris">
              {msg}
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {p.connected && (
          <button
            type="button"
            onClick={check}
            disabled={busy}
            className="rounded-full border border-duv-line px-4 py-2 text-[13px] font-bold hover:bg-duv-shell disabled:opacity-60"
          >
            {busy ? "Checking…" : "Check now"}
          </button>
        )}
        {p.configured && (
          <a
            href="/api/admin/zoho/connect"
            className={`rounded-full px-4 py-2 text-[13px] font-bold ${p.connected ? "border border-duv-line hover:bg-duv-shell" : "bg-ink text-white hover:bg-ink/90"}`}
          >
            {p.connected ? "Reconnect" : "Connect Zoho"}
          </a>
        )}
      </div>
    </section>
  );
}
