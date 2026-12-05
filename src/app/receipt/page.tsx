import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Mark";
import { verifyOrderToken, nowMs } from "@/lib/order-token";
import { getOrder } from "@/lib/orders-admin";
import { site, money } from "@/lib/site";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = {
  title: "Receipt",
  robots: { index: false, follow: false },
};
// Each request resolves a signed link to one order; nothing may be cached.
export const dynamic = "force-dynamic";

/**
 * The branded receipt.
 *
 * Opened from the "Download receipt" button in the confirmation and refund
 * emails. Same signed, expiring token as the tracking link, so it needs no
 * account. Like the tracking page it shows city and state only, never the
 * street address or phone, so a forwarded receipt leaks nothing new.
 */
export default async function Receipt({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const sessionId = t ? await verifyOrderToken(t, nowMs()) : null;
  const order = sessionId ? await getOrder(sessionId).catch(() => null) : null;
  if (!order || order.status === "unpaid") notFound();

  const placed = new Date(order.created * 1000).toLocaleDateString("en-US", {
    dateStyle: "long",
    timeZone: "America/Chicago",
  });
  const where = [order.address?.city, order.address?.state].filter(Boolean).join(", ");
  const net = Math.max(0, order.total - order.refundedAmount);

  return (
    <main id="main" className="min-h-dvh bg-paper px-4 py-8 print:bg-white print:p-0 sm:py-12">
      <div className="mx-auto mb-4 flex max-w-2xl flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/" className="text-[13.5px] font-semibold text-ink-3 hover:text-ink">
          ← duvcollections.com
        </Link>
        <PrintButton />
      </div>

      <article className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-mist bg-white shadow-card print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        <header className="flex flex-wrap items-center justify-between gap-4 bg-ink px-6 py-6 text-white sm:px-10 print:bg-white print:px-0 print:text-ink">
          <span className="print:hidden"><Logo reversed /></span>
          <span className="hidden print:block"><Logo /></span>
          <div className="text-right">
            <p className="font-display text-2xl font-extrabold tracking-[-0.03em]">
              {order.status === "refunded" ? "Refunded receipt" : "Receipt"}
            </p>
            <p className="mt-0.5 font-mono text-[12.5px] text-on-ink print:text-ink-3">#{order.ref}</p>
          </div>
        </header>
        <div className="h-1 bg-gradient-to-r from-flame to-iris print:hidden" />

        <div className="px-6 py-8 sm:px-10">
          <dl className="grid gap-5 text-[13.5px] sm:grid-cols-3">
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-duv-faint-ink">Date</dt>
              <dd className="mt-1 font-semibold">{placed}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-duv-faint-ink">Billed to</dt>
              <dd className="mt-1 font-semibold">
                {order.name ?? "Customer"}
                {where && <span className="block font-normal text-duv-muted">{where}</span>}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-duv-faint-ink">Paid with</dt>
              <dd className="mt-1 font-semibold">{order.paymentMethod ?? "Online payment"}</dd>
            </div>
          </dl>

          <table className="mt-8 w-full text-[14px]">
            <thead>
              <tr className="border-b-2 border-ink text-left text-[11px] uppercase tracking-[0.14em] text-duv-faint-ink">
                <th className="pb-2 font-bold">Item</th>
                <th className="pb-2 text-center font-bold">Qty</th>
                <th className="pb-2 text-right font-bold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {order.items.map((i, n) => (
                <tr key={n}>
                  <td className="py-3 pr-4 leading-snug">{i.title}</td>
                  <td className="py-3 text-center tabular-nums">{i.qty}</td>
                  <td className="py-3 text-right tabular-nums">{money(i.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ml-auto mt-4 max-w-xs space-y-1.5 border-t border-mist pt-4 text-[14px]">
            <Row label="Items" value={money(order.items.reduce((s, i) => s + i.amount, 0))} />
            {order.discount > 0 && <Row label="Discount (included above)" value={`−${money(order.discount)}`} />}
            <Row label="Shipping" value={order.shipping === 0 ? "Free" : money(order.shipping)} />
            <Row label="Sales tax" value={money(order.tax)} />
            <Row label="Total paid" value={money(order.total)} strong />
            {order.refundedAmount > 0 && (
              <>
                <Row label="Refunded" value={`−${money(order.refundedAmount)}`} />
                <Row label="Net paid" value={money(net)} strong />
              </>
            )}
          </dl>

          <footer className="mt-10 border-t border-mist pt-6 text-[12.5px] leading-relaxed text-duv-muted">
            <p className="font-semibold text-ink">{site.legalName}</p>
            <p>
              {site.url.replace("https://", "")} · {site.contact.support}
            </p>
            <p className="mt-3">
              Thank you for shopping with {site.name}. Questions about this order? Email us quoting #
              {order.ref}. You have {site.policy.returnWindowDays} days from delivery to start a return.
            </p>
          </footer>
        </div>
      </article>
    </main>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "pt-1.5 text-[15.5px] font-extrabold" : "text-duv-muted"}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
