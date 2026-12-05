import type { Metadata } from "next";
import Link from "next/link";
import { monthLines } from "@/lib/accounting";
import { money } from "@/lib/site";
import { nowMs } from "@/lib/home-config";

export const metadata: Metadata = { title: "Accounting" };

function months(now: number) {
  const out: string[] = [];
  const d = new Date(now);
  for (let i = 0; i < 12; i++) {
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 15));
    out.push(`${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export default async function Accounting({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const list = months(nowMs());
  const month = list.includes(m ?? "") ? m! : list[0];
  const [y, mo] = month.split("-").map(Number);
  const lines = await monthLines(y, mo).catch(() => null);
  const sum = (k: "total" | "tax" | "refunded" | "stripeFee" | "labelCost" | "productCost" | "productSales" | "shippingCharged") =>
    (lines ?? []).reduce((s, l) => s + l[k], 0);
  const profitKnown = (lines ?? []).filter((l) => l.profit !== null);
  const profit = profitKnown.reduce((s, l) => s + (l.profit ?? 0), 0);
  const missingCost = (lines ?? []).filter((l) => !l.costComplete).length;
  const label = new Date(Date.UTC(y, mo - 1, 15)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const card = "rounded-2xl border border-duv-line bg-white p-5 shadow-card";

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Accounting</h1>
          <p className="mt-1 text-[14px] text-duv-muted">Sales, fees, postage and profit per order. Sales tax is shown separately — it belongs to the state.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form className="flex gap-2">
            <select name="m" defaultValue={month} className="rounded-full border border-duv-line bg-white px-3 py-2 text-[13.5px] font-semibold">
              {list.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
            <button className="rounded-full border border-duv-line px-4 py-2 text-[13.5px] font-bold">Show</button>
          </form>
          <a href={`/api/admin/accounting?month=${month}`} className="btn btn-ink">Download CSV</a>
        </div>
      </div>

      {!lines ? (
        <p className={`${card} mt-6 text-duv-muted`}>Couldn&rsquo;t load Stripe data for {label}.</p>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Taken in (" + label + ")", money(sum("total")), `${lines.length} orders`],
              ["Sales tax to remit", money(sum("tax")), "Not income"],
              ["Costs", money(sum("stripeFee") + sum("labelCost") + sum("productCost") + sum("refunded")), `Fees ${money(sum("stripeFee"))} · Labels ${money(sum("labelCost"))} · Refunds ${money(sum("refunded"))}`],
              ["Net profit", money(profit), missingCost ? `${missingCost} order(s) excluded — missing cost prices` : "All orders costed"],
            ].map(([k, v, n]) => (
              <div key={k} className={card}>
                <p className="text-[12.5px] font-semibold text-duv-muted">{k}</p>
                <p className="mt-2 font-display text-[24px] font-extrabold tabular-nums">{v}</p>
                <p className="mt-1 text-[11.5px] text-duv-faint-ink">{n}</p>
              </div>
            ))}
          </div>
          {missingCost > 0 && (
            <p className="mt-3 text-[13px] text-duv-muted">
              Profit needs a cost price on each product. Add them in <Link href="/admin/products" className="font-bold text-iris underline underline-offset-4">Products</Link> (the &ldquo;Cost price&rdquo; field).
            </p>
          )}
          <div className="mt-6 overflow-x-auto rounded-2xl border border-duv-line bg-white shadow-card">
            <table className="w-full min-w-[860px] text-[13.5px]">
              <thead>
                <tr className="border-b border-duv-line text-left text-[11px] uppercase tracking-[0.1em] text-duv-faint">
                  {["Date", "Order", "Total", "Tax", "Stripe fee", "Label", "Product cost", "Refunded", "Profit"].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-duv-line tabular-nums">
                {lines.length === 0 ? (
                  <tr><td colSpan={9} className="px-4 py-10 text-center text-duv-muted">No orders in {label}.</td></tr>
                ) : (
                  lines.map((l) => (
                    <tr key={l.sessionId}>
                      <td className="px-4 py-2.5">{l.date}</td>
                      <td className="px-4 py-2.5"><Link href={`/admin/orders/${l.sessionId}`} className="font-mono font-bold text-iris">{l.ref}</Link></td>
                      <td className="px-4 py-2.5">{money(l.total)}</td>
                      <td className="px-4 py-2.5 text-duv-muted">{money(l.tax)}</td>
                      <td className="px-4 py-2.5">{money(l.stripeFee)}</td>
                      <td className="px-4 py-2.5">{money(l.labelCost)}</td>
                      <td className="px-4 py-2.5">{l.costComplete ? money(l.productCost) : "—"}</td>
                      <td className="px-4 py-2.5">{l.refunded ? money(l.refunded) : ""}</td>
                      <td className={`px-4 py-2.5 font-bold ${l.profit !== null && l.profit < 0 ? "text-flame-ink" : ""}`}>{l.profit === null ? "—" : money(l.profit)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
