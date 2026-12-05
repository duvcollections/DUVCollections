"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SyncNow() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg(null);
          const res = await fetch("/api/admin/ebay/sync", { method: "POST" });
          const d = await res.json().catch(() => ({}));
          setBusy(false);
          setMsg({ ok: res.ok, text: res.ok ? d.message : d.error ?? "Sync failed." });
          router.refresh();
        }}
        className="btn btn-ink disabled:opacity-50"
      >
        {busy ? "Syncing…" : "Sync now"}
      </button>
      {msg && <p className={`mt-2 text-[13px] font-semibold ${msg.ok ? "text-duv-green-ink" : "text-flame-ink"}`}>{msg.text}</p>}
    </div>
  );
}
