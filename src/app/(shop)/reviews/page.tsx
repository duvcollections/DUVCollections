import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { site } from "@/lib/site";
import { EBAY_PROFILE_URL, monthYear, storeReviews, storeReviewStats, type StoreReview } from "@/lib/store-reviews";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Customer reviews",
  description: `What buyers say about ${site.name}: every written feedback from our eBay store, unedited.`,
};

const PER_PAGE = 24;

const BADGE: Record<StoreReview["type"], string> = {
  Positive: "bg-[#e6f4ea] text-[#0b6331]",
  Neutral: "bg-mist text-duv-plum",
  Negative: "bg-flame/15 text-flame-ink",
};

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: raw } = await searchParams;
  const page = Math.max(1, Number.parseInt(raw ?? "1", 10) || 1);
  const [{ reviews, total }, stats] = await Promise.all([storeReviews({ page, perPage: PER_PAGE }), storeReviewStats()]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const pct = stats.total ? Math.round((stats.positive / stats.total) * 1000) / 10 : 0;

  return (
    <>
      <PageHeader
        eyebrow="Customer reviews"
        title="What our buyers"
        accent="say."
        lede={`Every written feedback buyers have left us on eBay — ${stats.total.toLocaleString("en-US")} of them, unedited. eBay's automatic "delivered on time" messages aren't included.`}
      >
        {stats.total > 0 && (
          <div className="mt-8 flex flex-wrap gap-2.5 text-[13px] font-semibold text-white/85">
            <span className="rounded-full bg-white/8 px-3.5 py-1.5 ring-1 ring-white/12">{pct}% positive</span>
            <span className="rounded-full bg-white/8 px-3.5 py-1.5 ring-1 ring-white/12">
              {stats.positive} positive · {stats.neutral} neutral · {stats.negative} negative
            </span>
            <a href={EBAY_PROFILE_URL} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/8 px-3.5 py-1.5 underline-offset-4 ring-1 ring-white/12 hover:underline">
              Check them on eBay ↗
            </a>
          </div>
        )}
      </PageHeader>

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        {reviews.length === 0 ? (
          <p className="rounded-[24px] bg-white p-6 text-[14.5px] text-duv-muted ring-1 ring-ink/8">Reviews are on their way.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <li key={r.id} className="flex flex-col rounded-[24px] bg-white p-6 ring-1 ring-ink/8">
                <span className={`self-start rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${BADGE[r.type]}`}>{r.type}</span>
                <p className="mt-3 flex-1 whitespace-pre-line text-[15px] leading-relaxed text-ink/90">{r.comment}</p>
                {r.productSlug && (
                  <Link href={`/product/${r.productSlug}`} className="mt-3 truncate text-[13px] font-semibold text-iris underline underline-offset-4">
                    {r.productTitle}
                  </Link>
                )}
                <p className="mt-3 text-[12.5px] text-duv-faint-ink">
                  {r.buyer} · Verified eBay buyer{r.leftAt ? ` · ${monthYear(r.leftAt)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <nav aria-label="Review pages" className="mt-10 flex items-center justify-center gap-3 text-[14px] font-bold">
            {page > 1 ? (
              <Link href={`/reviews?page=${page - 1}`} className="rounded-full border border-duv-line bg-white px-4 py-2 hover:bg-duv-shell">
                ← Newer
              </Link>
            ) : null}
            <span className="text-duv-muted">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link href={`/reviews?page=${page + 1}`} className="rounded-full border border-duv-line bg-white px-4 py-2 hover:bg-duv-shell">
                Older →
              </Link>
            ) : null}
          </nav>
        )}
      </div>
    </>
  );
}
