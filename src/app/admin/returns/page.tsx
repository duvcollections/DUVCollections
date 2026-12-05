import type { Metadata } from "next";
import Link from "next/link";
import { listReturns, RETURN_REASONS, type ReturnStatus } from "@/lib/returns";

export const metadata: Metadata = { title: "Returns" };

const TABS: { id: ReturnStatus | "open" | "all"; label: string }[] = [
  { id: "requested", label: "To review" },
  { id: "open", label: "In progress" },
  { id: "all", label: "All" },
];
const TONE: Record<string, string> = {
  requested: "bg-flame/15 text-flame-ink",
  approved: "bg-iris/12 text-iris",
  received: "bg-gold/30 text-duv-plum",
  refunded: "bg-duv-mint/35 text-duv-green-ink",
  rejected: "bg-mist text-duv-muted",
};

export default async function ReturnsAdmin({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const tab = TABS.find((t) => t.id === s)?.id ?? "requested";
  const list = await listReturns(tab);
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Returns</h1>
      <p className="mt-1 text-[14px] text-duv-muted">Customers start returns from their order page. Approving buys a prepaid label and emails it.</p>
      <nav className="mt-6 inline-flex gap-1 rounded-full border border-duv-line bg-white p-1">
        {TABS.map((t) => (
          <Link key={t.id} href={`/admin/returns?s=${t.id}`} aria-current={t.id === tab ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-[13px] font-bold ${t.id === tab ? "bg-ink text-white" : "text-duv-muted hover:text-ink"}`}>{t.label}</Link>
        ))}
      </nav>
      {list.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-duv-line bg-white px-6 py-12 text-center text-[14px] text-duv-muted">Nothing here.</p>
      ) : (
        <ul className="mt-6 divide-y divide-duv-line overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
          {list.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/returns/${r.id}`} className="flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-duv-shell">
                <span className="font-mono text-[13px] font-bold text-iris">R-{r.id}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold capitalize ${TONE[r.status]}`}>{r.status}</span>
                <span className="min-w-0 flex-1 truncate text-[14px]">
                  Order {r.orderRef} · {RETURN_REASONS[r.reason]} · {r.items.map((i) => `${i.qty}× ${i.title}`).join(", ")}
                </span>
                <span className="text-[12px] text-duv-faint-ink">{r.createdAt.slice(0, 10)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
