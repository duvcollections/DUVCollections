import type { Metadata } from "next";
import Link from "next/link";
import { listReviews, type Review } from "@/lib/reviews";
import { getProducts } from "@/lib/catalog";
import { Stars } from "@/components/Stars";
import { ReviewActions } from "./ReviewActions";

export const metadata: Metadata = { title: "Reviews" };

const TABS = [
  { id: "pending", label: "Waiting" },
  { id: "approved", label: "Published" },
  { id: "rejected", label: "Rejected" },
] as const;

export default async function ReviewsAdmin({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const tab = (TABS.find((t) => t.id === s)?.id ?? "pending") as Review["status"];
  const [reviews, products] = await Promise.all([listReviews(tab), getProducts()]);
  const bySku = new Map(products.map((p) => [p.sku, p]));

  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Reviews</h1>
      <p className="mt-1 text-[14px] text-duv-muted">From verified buyers only. Nothing shows on the shop until you approve it.</p>
      <nav aria-label="Filter reviews" className="mt-6 inline-flex gap-1 rounded-full border border-duv-line bg-white p-1">
        {TABS.map((t) => (
          <Link key={t.id} href={`/admin/reviews?s=${t.id}`} aria-current={t.id === tab ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-[13px] font-bold ${t.id === tab ? "bg-ink text-white" : "text-duv-muted hover:text-ink"}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      {reviews.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-duv-line bg-white px-6 py-12 text-center text-[14px] text-duv-muted">
          {tab === "pending" ? "No reviews waiting." : "Nothing here yet."}
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {reviews.map((r) => {
            const p = bySku.get(r.sku);
            return (
              <li key={r.id} className="rounded-2xl border border-duv-line bg-white p-5 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <Stars value={r.rating} /> <span className="text-[13px] font-bold">{r.rating}/5</span>
                      {p && <Link href={`/product/${p.slug}`} className="truncate text-[13px] font-semibold text-iris underline underline-offset-4">{p.title}</Link>}
                    </p>
                    {r.title && <p className="mt-2 font-display text-[16px] font-extrabold">{r.title}</p>}
                    <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed">{r.body}</p>
                    <p className="mt-2 text-[12px] text-duv-faint-ink">{r.name} · {r.email} · {r.createdAt.slice(0, 10)}</p>
                  </div>
                  <ReviewActions id={r.id} status={r.status} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
