import type { Metadata } from "next";
import Link from "next/link";
import { countBySource, listReviews, type Review } from "@/lib/reviews";
import { EbayReviewsBar } from "./EbayReviewsBar";
import { StoreReviewToggle } from "./StoreReviewToggle";
import { monthYear, storeReviews } from "@/lib/store-reviews";
import { getProducts } from "@/lib/catalog";
import { Stars } from "@/components/Stars";
import { ReviewActions } from "./ReviewActions";

export const metadata: Metadata = { title: "Reviews" };

const TABS = [
  { id: "pending", label: "Waiting" },
  { id: "approved", label: "Published" },
  { id: "rejected", label: "Rejected" },
] as const;

export default async function ReviewsAdmin({ searchParams }: { searchParams: Promise<{ s?: string; src?: string }> }) {
  const { s, src } = await searchParams;
  if (s === "store") return <StoreFeedback page={Number(src) || 1} />;
  const tab = (TABS.find((t) => t.id === s)?.id ?? "pending") as Review["status"];
  const source = src === "ebay" || src === "site" ? src : undefined;
  const [reviews, products, counts] = await Promise.all([listReviews(tab, source), getProducts(), countBySource()]);
  const bySku = new Map(products.map((p) => [p.sku, p]));

  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Reviews</h1>
      <p className="mt-1 text-[14px] text-duv-muted">From verified buyers here and on eBay. Nothing shows on the shop until you approve it.</p>
      <EbayReviewsBar pending={counts.ebayPending} total={counts.ebayTotal} />
      <nav aria-label="Filter reviews" className="mt-6 inline-flex gap-1 rounded-full border border-duv-line bg-white p-1">
        {TABS.map((t) => (
          <Link key={t.id} href={`/admin/reviews?s=${t.id}${source ? `&src=${source}` : ""}`} aria-current={t.id === tab ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-[13px] font-bold ${t.id === tab ? "bg-ink text-white" : "text-duv-muted hover:text-ink"}`}>
            {t.label}
          </Link>
        ))}
        <Link href="/admin/reviews?s=store" className="rounded-full px-4 py-1.5 text-[13px] font-bold text-duv-muted hover:text-ink">
          eBay store reviews
        </Link>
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
                    <p className="mt-2 text-[12px] text-duv-faint-ink">
                      {r.source === "ebay" ? <span className="mr-1 rounded-full bg-iris/12 px-2 py-0.5 font-bold text-iris">eBay</span> : null}
                      {r.name}{r.email ? ` · ${r.email}` : ""} · {r.createdAt.slice(0, 10)}
                    </p>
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

/** All written eBay feedback shown on /reviews, with Hide / Show. */
async function StoreFeedback({ page }: { page: number }) {
  const { reviews, total } = await storeReviews({ page, perPage: 50, includeHidden: true });
  const pages = Math.max(1, Math.ceil(total / 50));
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">eBay store reviews</h1>
      <p className="mt-1 text-[14px] text-duv-muted">
        {total} written reviews from eBay, shown on <Link href="/reviews" className="font-semibold text-iris underline underline-offset-4">/reviews</Link> and the
        homepage. Hide one only for personal details, spam or abuse — not because of its rating.
      </p>
      <p className="mt-4">
        <Link href="/admin/reviews" className="text-[13px] font-bold text-iris">← Product reviews</Link>
      </p>
      <ul className="mt-4 divide-y divide-duv-line overflow-hidden rounded-2xl border border-duv-line bg-white">
        {reviews.map((r) => (
          <li key={r.id} className={`flex items-start gap-4 px-5 py-4 ${r.hidden ? "opacity-50" : ""}`}>
            <div className="min-w-0 flex-1">
              <p className="text-[14px]">{r.comment}</p>
              <p className="mt-1 text-[12px] text-duv-faint-ink">
                {r.type} · {r.buyer} · {monthYear(r.leftAt)}{r.productTitle ? ` · ${r.productTitle}` : ""}{r.hidden ? " · hidden" : ""}
              </p>
            </div>
            <StoreReviewToggle id={r.id} hidden={r.hidden} />
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <p className="mt-4 flex gap-3 text-[13px] font-bold">
          {page > 1 && <Link href={`/admin/reviews?s=store&src=${page - 1}`}>← Newer</Link>}
          <span className="text-duv-muted">Page {page} of {pages}</span>
          {page < pages && <Link href={`/admin/reviews?s=store&src=${page + 1}`}>Older →</Link>}
        </p>
      )}
    </>
  );
}
