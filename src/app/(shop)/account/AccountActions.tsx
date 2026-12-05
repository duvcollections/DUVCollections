"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/account/logout", { method: "POST" });
        router.refresh();
      }}
      className="text-[13.5px] font-bold text-white/80 underline underline-offset-4 hover:text-white"
    >
      Sign out
    </button>
  );
}

const field =
  "w-full rounded-[14px] border-0 bg-mist px-3.5 py-2.5 text-[14.5px] ring-1 ring-ink/8 focus:bg-white focus:ring-2 focus:ring-iris focus:outline-none";

export function AddressForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn btn-ink">
        Add an address
      </button>
    );
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        const body = Object.fromEntries(new FormData(e.currentTarget));
        const res = await fetch("/api/account/address", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        const d = await res.json().catch(() => ({}));
        setBusy(false);
        if (!res.ok) return setErr(d.error ?? "Couldn't save.");
        setOpen(false);
        router.refresh();
      }}
      className="grid gap-3 rounded-[24px] bg-white p-5 ring-1 ring-ink/8 sm:grid-cols-6"
    >
      <input name="name" required placeholder="Full name" autoComplete="name" className={`${field} sm:col-span-6`} />
      <input name="line1" required placeholder="Street address" autoComplete="address-line1" className={`${field} sm:col-span-6`} />
      <input name="line2" placeholder="Apt, suite (optional)" autoComplete="address-line2" className={`${field} sm:col-span-6`} />
      <input name="city" required placeholder="City" autoComplete="address-level2" className={`${field} sm:col-span-3`} />
      <input name="state" required placeholder="State (TX)" maxLength={2} autoComplete="address-level1" className={`${field} uppercase sm:col-span-1`} />
      <input name="zip" required placeholder="ZIP" inputMode="numeric" autoComplete="postal-code" className={`${field} sm:col-span-2`} />
      <input name="phone" placeholder="Phone (optional)" autoComplete="tel" className={`${field} sm:col-span-6`} />
      {err && <p role="alert" className="text-[13px] font-semibold text-flame-ink sm:col-span-6">{err}</p>}
      <div className="flex gap-3 sm:col-span-6">
        <button type="submit" disabled={busy} className="btn btn-ink disabled:opacity-50">{busy ? "Saving…" : "Save address"}</button>
        <button type="button" onClick={() => setOpen(false)} className="text-[13px] font-bold text-duv-muted underline underline-offset-4">Cancel</button>
      </div>
    </form>
  );
}

export function AddressButtons({ id, isDefault }: { id: number; isDefault: boolean }) {
  const router = useRouter();
  const act = async (action: string) => {
    await fetch("/api/account/address", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, id }) });
    router.refresh();
  };
  return (
    <div className="mt-3 flex gap-3 text-[12.5px] font-bold">
      {!isDefault && <button type="button" onClick={() => act("default")} className="text-iris underline underline-offset-4">Make default</button>}
      <button type="button" onClick={() => act("delete")} className="text-duv-muted underline underline-offset-4 hover:text-flame-ink">Remove</button>
    </div>
  );
}
