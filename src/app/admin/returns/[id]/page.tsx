import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getReturn, RETURN_REASONS, weCoverLabel } from "@/lib/returns";
import { getOrder } from "@/lib/orders-admin";
import { money } from "@/lib/site";
import { ReturnActions } from "./ReturnActions";

export const metadata: Metadata = { title: "Return" };

export default async function ReturnDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await getReturn(Number(id));
  if (!r) notFound();
  const order = await getOrder(r.sessionId).catch(() => null);
  const returned = order
    ? r.items.reduce((sum, it) => {
        const line = order.items.find((x) => x.title === it.title);
        return sum + (line ? (line.amount / line.qty) * it.qty : 0);
      }, 0)
    : 0;
  const deduct = !weCoverLabel(r.reason) && r.labelCost ? r.labelCost : 0;
  const card = "rounded-2xl border border-duv-line bg-white p-5 shadow-card";

  return (
    <>
      <Link href="/admin/returns" className="text-[13px] font-bold text-duv-violet underline underline-offset-4">← All returns</Link>
      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-[-0.03em]">Return R-{r.id}</h1>
      <p className="mt-1 text-[14px] text-duv-muted">
        Order <Link href={`/admin/orders/${r.sessionId}`} className="font-mono font-bold text-iris underline underline-offset-4">{r.orderRef}</Link> · {r.email} · {r.createdAt.slice(0, 16)} UTC
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-4">
          <section className={card}>
            <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-duv-faint-ink">Coming back</p>
            <ul className="mt-2 space-y-1 text-[14.5px]">{r.items.map((i) => <li key={i.title}>{i.qty} × {i.title}</li>)}</ul>
            <p className="mt-4 text-[12px] font-bold uppercase tracking-[0.12em] text-duv-faint-ink">Reason</p>
            <p className="mt-1 text-[14.5px] font-semibold">{RETURN_REASONS[r.reason]}</p>
            {r.details && <p className="mt-2 whitespace-pre-wrap text-[14px] text-duv-muted">{r.details}</p>}
          </section>
          <section className={card}>
            <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-duv-faint-ink">Refund guide</p>
            <dl className="mt-2 space-y-1 text-[14px]">
              <div className="flex justify-between"><dt>Items returned</dt><dd className="tabular-nums">{money(returned)}</dd></div>
              <div className="flex justify-between"><dt>Return label {weCoverLabel(r.reason) ? "(on us)" : "(deducted)"}</dt><dd className="tabular-nums">{deduct ? `−${money(deduct)}` : r.labelCost === null ? "after approval" : "$0.00"}</dd></div>
              <div className="flex justify-between border-t border-duv-line pt-1 font-bold"><dt>Suggested refund</dt><dd className="tabular-nums">{money(Math.max(0, returned - deduct))}</dd></div>
            </dl>
            <p className="mt-2 text-[12px] text-duv-faint-ink">Refund from the order page once the parcel arrives. Sales tax on returned items is refunded by Stripe with the amount.</p>
          </section>
          {r.labelUrl && (
            <section className={card}>
              <p className="text-[14px]">Label: <a href={r.labelUrl} target="_blank" rel="noopener" className="font-bold text-iris underline underline-offset-4">PDF</a> · Tracking <span className="font-mono">{r.tracking}</span> · Cost {money(r.labelCost ?? 0)}</p>
              {r.note && <p className="mt-2 text-[13.5px] text-duv-muted">Note sent: {r.note}</p>}
            </section>
          )}
        </div>
        <div>
          <p className="mb-2 text-[13px] font-bold capitalize">Status: {r.status}</p>
          <ReturnActions id={r.id} status={r.status} weCover={weCoverLabel(r.reason)} />
        </div>
      </div>
    </>
  );
}
