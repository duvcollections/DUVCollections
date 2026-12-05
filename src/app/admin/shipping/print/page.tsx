import type { Metadata } from "next";
import { getOrder } from "@/lib/orders-admin";
import { Logo } from "@/components/Mark";
import { site } from "@/lib/site";
import { PrintNow } from "./PrintNow";

export const metadata: Metadata = { title: "Print labels" };

/**
 * One document for the whole batch: each order's 4×6 label, then its packing
 * slip, each on its own page. Print it, or "Save as PDF" for one file.
 */
export default async function PrintBatch({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const { ids } = await searchParams;
  const orders = (await Promise.all((ids ?? "").split(",").filter(Boolean).slice(0, 25).map((id) => getOrder(id).catch(() => null)))).filter(
    (o): o is NonNullable<typeof o> => Boolean(o),
  );
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-[14px] text-duv-muted">{orders.length} order{orders.length === 1 ? "" : "s"} · label then packing slip for each.</p>
        <PrintNow />
      </div>
      <style>{`@media print { @page { margin: 0.25in; } .sheet { break-after: page; } .sheet:last-child { break-after: auto; } }`}</style>
      {orders.map((o) => (
        <div key={o.id}>
          <section className="sheet mb-8 flex justify-center rounded-2xl border border-duv-line bg-white p-4 print:mb-0 print:border-0 print:p-0">
            {o.labelUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={o.labelUrl} alt={`Shipping label for ${o.ref}`} className="h-auto w-[4in] max-w-full" />
            ) : (
              <p className="p-10 text-center text-duv-muted">No label image for {o.ref}.</p>
            )}
          </section>
          <section className="sheet mb-10 rounded-2xl border border-duv-line bg-white p-8 print:mb-0 print:border-0">
            <div className="flex items-start justify-between gap-6">
              <Logo />
              <div className="text-right text-[13px]">
                <p className="font-display text-xl font-extrabold">Packing slip</p>
                <p className="font-mono">#{o.ref}</p>
                <p>{new Date(o.created * 1000).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "America/Chicago" })}</p>
              </div>
            </div>
            <div className="mt-6 text-[14px]">
              <p className="font-bold">Ship to</p>
              <p>{o.name}</p>
              {o.address && (
                <p>
                  {o.address.line1}
                  {o.address.line2 ? `, ${o.address.line2}` : ""}
                  <br />
                  {o.address.city}, {o.address.state} {o.address.postal_code}
                </p>
              )}
            </div>
            <table className="mt-6 w-full text-[14px]">
              <thead>
                <tr className="border-b-2 border-ink text-left">
                  <th className="py-2">Item</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">✓</th>
                </tr>
              </thead>
              <tbody>
                {o.items.map((i, n) => (
                  <tr key={n} className="border-b border-duv-line">
                    <td className="py-2">{i.title}</td>
                    <td className="py-2 text-right font-bold">{i.qty}</td>
                    <td className="py-2 text-right">☐</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-8 text-[12.5px] text-duv-muted">
              Thank you for shopping with {site.name}! Questions or a problem? {site.contact.support} — quote #{o.ref}.
            </p>
          </section>
        </div>
      ))}
    </div>
  );
}
