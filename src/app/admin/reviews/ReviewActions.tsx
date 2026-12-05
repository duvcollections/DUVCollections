"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ReviewActions({ id, status }: { id: number; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function set(s: string) {
    setBusy(true);
    const res = await fetch("/api/admin/reviews", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, status: s }),
    });
    setBusy(false);
    if (res.ok) router.refresh();
  }
  return (
    <div className="flex gap-2">
      {status !== "approved" && (
        <button type="button" disabled={busy} onClick={() => set("approved")} className="rounded-full bg-ink px-4 py-2 text-[13px] font-bold text-white hover:bg-iris disabled:opacity-50">
          Approve
        </button>
      )}
      {status !== "rejected" && (
        <button type="button" disabled={busy} onClick={() => set("rejected")} className="rounded-full border border-duv-line px-4 py-2 text-[13px] font-bold hover:border-flame hover:text-flame-ink disabled:opacity-50">
          {status === "approved" ? "Hide" : "Reject"}
        </button>
      )}
    </div>
  );
}
