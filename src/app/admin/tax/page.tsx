import type { Metadata } from "next";
import { nexusReport } from "@/lib/tax-nexus";
import { money } from "@/lib/site";

export const metadata: Metadata = { title: "Sales tax" };

const TONE = {
  registered: "bg-duv-mint/35 text-duv-green-ink",
  over: "bg-flame text-white",
  watch: "bg-gold/40 text-ink",
  fine: "bg-mist text-duv-muted",
} as const;
const LABEL = { registered: "Registered", over: "Over threshold", watch: "Getting close", fine: "Below threshold" } as const;

export default async function TaxPage() {
  const r = await nexusReport().catch(() => null);
  const card = "rounded-2xl border border-duv-line bg-white p-5 shadow-card";
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Sales tax</h1>
      <p className="mt-1 max-w-3xl text-[14px] text-duv-muted">
        Stripe calculates and collects tax at checkout in the states you&rsquo;re registered in. Registering and filing are
        yours (or your accountant&rsquo;s) to do — this page shows where your website sales are and how close each state is
        to its &ldquo;economic nexus&rdquo; line, after which a state expects you to register.
      </p>
      {!r ? (
        <p className={`${card} mt-6 text-duv-muted`}>Couldn&rsquo;t load data from Stripe.</p>
      ) : (
        <>
          <p className="mt-4 text-[13.5px]">
            <strong>Registered with Stripe Tax:</strong> {r.registrations.length ? r.registrations.join(", ") : "none"} ·
            Website sales since {r.since}.
          </p>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-duv-line bg-white shadow-card">
            <table className="w-full min-w-[640px] text-[13.5px]">
              <thead>
                <tr className="border-b border-duv-line text-left text-[11px] uppercase tracking-[0.1em] text-duv-faint">
                  <th className="px-4 py-3">State</th><th className="px-4 py-3">Sales (12 mo)</th><th className="px-4 py-3">Orders</th><th className="px-4 py-3">Threshold</th><th className="px-4 py-3">Progress</th><th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-duv-line tabular-nums">
                {r.rows.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-duv-muted">No website orders in the last 12 months yet.</td></tr>
                ) : (
                  r.rows.map((x) => (
                    <tr key={x.state}>
                      <td className="px-4 py-2.5 font-bold">{x.state}</td>
                      <td className="px-4 py-2.5">{money(x.sales)}</td>
                      <td className="px-4 py-2.5">{x.orders}</td>
                      <td className="px-4 py-2.5">{x.noSalesTax ? "No sales tax" : money(x.threshold)}</td>
                      <td className="px-4 py-2.5">
                        <div className="h-1.5 w-28 rounded-full bg-mist"><div className="h-full rounded-full bg-iris" style={{ width: `${Math.min(100, x.pctOfThreshold)}%` }} /></div>
                      </td>
                      <td className="px-4 py-2.5"><span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${TONE[x.status]}`}>{LABEL[x.status]}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className={`${card} mt-6 text-[13.5px] leading-relaxed text-duv-muted`}>
            <p className="font-bold text-ink">Good to know</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Most states use $100,000 in sales a year; CA, NY and TX use $500,000; AL and MS $250,000; NY and CT also need a minimum number of orders. Measurement periods differ (calendar year vs. trailing 12 months).</li>
              <li>This only sees website sales. Some states count marketplace sales (eBay) toward the line, even though eBay collects that tax for you.</li>
              <li>Stripe Tax also monitors thresholds for you: Stripe dashboard → Tax → Registrations.</li>
              <li>When a state turns &ldquo;Getting close&rdquo;, talk to your accountant about registering, then add the registration in Stripe so checkout starts collecting there.</li>
            </ul>
          </div>
        </>
      )}
    </>
  );
}
