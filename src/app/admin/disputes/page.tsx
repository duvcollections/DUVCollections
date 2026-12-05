import type { Metadata } from "next";
import Link from "next/link";
import { listDisputes } from "@/lib/disputes";
import { money } from "@/lib/site";
import { EvidenceForm } from "./EvidenceForm";

export const metadata: Metadata = { title: "Disputes" };

export default async function Disputes() {
  const list = await listDisputes().catch(() => null);
  const card = "rounded-2xl border border-duv-line bg-white p-5 shadow-card";
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Disputes</h1>
      <p className="mt-1 max-w-2xl text-[14px] text-duv-muted">
        When a customer disputes a charge with their bank. Evidence is pre-filled from the order — check it, add anything
        useful (like customer messages), and submit before the deadline. You&rsquo;ll also get an urgent alert when one arrives.
      </p>
      {!list ? (
        <p className={`${card} mt-6 text-duv-muted`}>Couldn&rsquo;t load disputes from Stripe.</p>
      ) : list.length === 0 ? (
        <p className={`${card} mt-6 text-center text-duv-muted`}>No disputes. 🎉</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {list.map((d) => (
            <li key={d.id} className={card}>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <p className="font-display text-lg font-extrabold">{money(d.amount)} · {d.reason.replace(/_/g, " ")}</p>
                <p className="text-[13px] font-bold capitalize">{d.status.replace(/_/g, " ")}</p>
              </div>
              <p className="mt-1 text-[13px] text-duv-muted">
                {d.order ? <>Order <Link href={`/admin/orders/${d.order.id}`} className="font-mono font-bold text-iris">{d.order.ref}</Link> · </> : "Order not found · "}
                {d.dueBy && <>Evidence due {new Date(d.dueBy * 1000).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "America/Chicago" })}</>}
              </p>
              {d.status === "needs_response" || d.status === "warning_needs_response" ? (
                <EvidenceForm id={d.id} initial={d.evidence as Record<string, string | undefined>} />
              ) : (
                <p className="mt-2 text-[13px] text-duv-muted">{d.submitted ? "Evidence submitted." : "No action needed right now."}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
