"use client";

import { useRouter } from "next/navigation";

export function ResolveButton({ id }: { id: number }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/admin/alerts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
        router.refresh();
      }}
      className="rounded-full border border-duv-line px-3.5 py-1.5 text-[12.5px] font-bold hover:border-ink"
    >
      Mark resolved
    </button>
  );
}
