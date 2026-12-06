"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function StoreReviewToggle({ id, hidden }: { id: string; hidden: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/admin/store-reviews", { method: "POST", body: JSON.stringify({ id, hidden: !hidden }) });
        router.refresh();
        setBusy(false);
      }}
      className="shrink-0 rounded-full border border-duv-line px-3.5 py-1.5 text-[12.5px] font-bold hover:bg-duv-shell disabled:opacity-60"
    >
      {hidden ? "Show on site" : "Hide"}
    </button>
  );
}
