"use client";

import { useState } from "react";
import type { ShippoRate } from "@/lib/shippo";

type Row = { id: string; ref: string; name: string | null; city: string; weightOz: number; box: string; rates: ShippoRate[]; error?: string };
type Result = { id: string; ref: string; ok: boolean; tracking?: string; amount?: number; error?: string; emailed?: boolean };

const money = (n: number) => `$${n.toFixed(2)}`;

export function BatchShip() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [pick, setPick] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"rates" | "buy" | null>(null);
  const [results, setResults] = useState<Result[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    setBusy("rates");
    setErr(null);
    setResults(null);
    const res = await fetch("/api/admin/shippo/batch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "rates" }) });
    const d = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return setErr(d.error ?? "Couldn't get rates.");
    setRows(d.orders);
    // Cheapest rate preselected for each order (rates arrive sorted, cheapest first).
    setPick(Object.fromEntries((d.orders as Row[]).filter((r) => r.rates[0]).map((r) => [r.id, r.rates[0].id])));
  }

  const chosen = (rows ?? []).filter((r) => pick[r.id]);
  const total = chosen.reduce((s, r) => s + (r.rates.find((x) => x.id === pick[r.id])?.amount ?? 0), 0);

  async function buyAll() {
    if (!confirm(`Buy ${chosen.length} label${chosen.length === 1 ? "" : "s"} for ${money(total)}? Customers get their tracking emails straight away.`)) return;
    setBusy("buy");
    setErr(null);
    const res = await fetch("/api/admin/shippo/batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "buy", picks: chosen.map((r) => ({ id: r.id, rateId: pick[r.id] })) }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return setErr(d.error ?? "Couldn't buy labels.");
    setResults(d.results);
    setRows(null);
  }

  if (results) {
    const ok = results.filter((r) => r.ok);
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-duv-line bg-white p-5 shadow-card">
          <p className="font-display text-xl font-extrabold">{ok.length} label{ok.length === 1 ? "" : "s"} bought · {money(ok.reduce((s, r) => s + (r.amount ?? 0), 0))}</p>
          <ul className="mt-3 space-y-1 text-[14px]">
            {results.map((r) => (
              <li key={r.id} className={r.ok ? "" : "font-semibold text-flame-ink"}>
                {r.ref}: {r.ok ? `${r.tracking}${r.emailed ? " · customer emailed" : ""}` : r.error}
              </li>
            ))}
          </ul>
          {ok.length > 0 && (
            <a href={`/admin/shipping/print?ids=${ok.map((r) => r.id).join(",")}`} target="_blank" className="btn btn-ink mt-5">
              Print labels &amp; packing slips
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!rows ? (
        <button type="button" onClick={load} disabled={busy !== null} className="btn btn-ink disabled:opacity-50">
          {busy === "rates" ? "Getting rates for every order…" : "Get rates for all orders waiting to ship"}
        </button>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-duv-line bg-white px-5 py-10 text-center text-[14px] text-duv-muted shadow-card">Nothing waiting to ship. 🎉</p>
      ) : (
        <>
          <ul className="divide-y divide-duv-line overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
            {rows.map((r) => (
              <li key={r.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_minmax(16rem,22rem)] sm:items-center">
                <div className="min-w-0">
                  <p className="font-mono text-[13px] font-bold text-iris">{r.ref}</p>
                  <p className="truncate text-[14px] font-semibold">{r.name} <span className="font-normal text-duv-muted">· {r.city}</span></p>
                  <p className="text-[12px] text-duv-faint-ink">{r.weightOz} oz · {r.box}</p>
                </div>
                {r.rates.length === 0 ? (
                  <p className="text-[13px] font-semibold text-flame-ink">{r.error ?? "No rates"} — buy this one from the order page.</p>
                ) : (
                  <select
                    value={pick[r.id] ?? ""}
                    onChange={(e) => setPick({ ...pick, [r.id]: e.target.value })}
                    className="w-full rounded-xl border border-duv-line bg-white px-3 py-2 text-[13.5px]"
                    aria-label={`Rate for ${r.ref}`}
                  >
                    <option value="">Skip this order</option>
                    {r.rates.map((x) => (
                      <option key={x.id} value={x.id}>
                        {money(x.amount)} · {x.carrier} {x.service}{x.estimatedDays ? ` · ${x.estimatedDays}d` : ""}
                      </option>
                    ))}
                  </select>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-ink px-5 py-4 text-white">
            <p className="text-[15px]"><strong>{chosen.length}</strong> label{chosen.length === 1 ? "" : "s"} · <strong>{money(total)}</strong></p>
            <button type="button" onClick={buyAll} disabled={busy !== null || chosen.length === 0} className="btn btn-lime ml-auto disabled:opacity-50">
              {busy === "buy" ? "Buying…" : `Buy ${chosen.length} label${chosen.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </>
      )}
      {err && <p role="alert" className="text-[13.5px] font-semibold text-flame-ink">{err}</p>}
    </div>
  );
}
