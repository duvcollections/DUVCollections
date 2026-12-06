import { site } from "@/lib/site";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { ProductGrid } from "@/components/ProductCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { getCategory, byCategory, subcategoriesOf } from "@/lib/catalog";
import { CategoryFilter } from "./CategoryFilter";
import { Suspense } from "react";
import { SortControl } from "@/components/SortControl";


/**
 * Rendered per request, not prerendered at build time.
 *
 * D1 is only reachable through the Cloudflare request context. At build time
 * `getCloudflareContext()` throws, `getDb()` returns null, and `allProducts()`
 * quietly falls back to the seed JSON — which has no photographs, no live
 * stock and no cost prices. A prerendered page therefore bakes in the seed and
 * shows it forever, which is exactly the bug where five saved image URLs sat
 * correctly in D1 and never appeared on the product page.
 *
 * `revalidate` alone could not fix that: the first render still happened at
 * build time against the seed, and re-rendering later still produced a page
 * built from whatever the build saw. The data has to be read where the
 * binding exists, so the render has to happen there too.
 *
 * The cost is one Worker invocation per uncached page view. Cloudflare's free
 * tier allows 100k/day and the CDN still absorbs repeat hits within the
 * cache window below, so this stays comfortably inside budget.
 */
export const dynamic = "force-dynamic";

type Params = { category: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { category } = await params;
  const c = await getCategory(category);
  if (!c) return {};
  return { title: c.name, description: c.blurb };
}

const CHIP_BASE = "rounded-full px-4 py-2.5 text-[13.5px] font-bold ring-1 transition-colors";

export default async function CategoryPage({ params }: { params: Promise<Params> }) {
  const { category } = await params;
  const c = await getCategory(category);
  if (!c) notFound();

  const subs = await subcategoriesOf(category);
  const all = await byCategory(category);
  const lotCount = all.filter((p) => p.wholesale).length;

  return (
    <>
      <PageHeader eyebrow={`${all.length} products`} title={c.name} lede={c.long}>
        <div className="mt-8 flex flex-wrap gap-2.5 text-[13px] font-semibold text-white/85">
          <span className="rounded-full bg-white/8 px-3.5 py-1.5 ring-1 ring-white/12">Ships from Texas</span>
          <span className="rounded-full bg-white/8 px-3.5 py-1.5 ring-1 ring-white/12">{site.policy.returnWindowDays}-day returns</span>
          <span className="rounded-full bg-white/8 px-3.5 py-1.5 ring-1 ring-white/12">Secure checkout</span>
        </div>
      </PageHeader>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <Breadcrumbs
          trail={[{ href: "/", label: "Home" }, { href: "/shop", label: "Shop" }, { label: c.name }]}
        />

        {/* Renders nothing — it reads the query string and hides what doesn't
            match, so this page can stay prerendered. */}
        <Suspense fallback={null}>
          <CategoryFilter allCount={all.length} />
        </Suspense>

        {subs.length > 1 && (
          <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter by type">
            <a
              href={`/shop/${category}`}
              data-chip-sub=""
              data-base={CHIP_BASE}
              aria-current="true"
              className={`${CHIP_BASE} bg-ink text-white ring-ink`}
            >
              All <span className="ml-1 text-white/70">{all.length}</span>
            </a>
            {subs.map((s) => (
              <a
                key={s.id}
                href={`/shop/${category}?sub=${s.id}`}
                data-chip-sub={s.id}
                data-base={CHIP_BASE}
                className={`${CHIP_BASE} bg-white text-ink ring-ink/10 hover:ring-iris`}
              >
                {s.label} <span className="ml-1 text-duv-faint-ink">{s.count}</span>
              </a>
            ))}
          </div>
        )}

        {lotCount > 0 && (
          <div className="mb-6">
            <a
              href={`/shop/${category}?lot=1`}
              data-chip-lot=""
              data-base={`${CHIP_BASE} inline-flex items-center gap-2`}
              className={`${CHIP_BASE} inline-flex items-center gap-2 bg-white text-ink ring-ink/10 hover:ring-iris`}
            >
              <span data-lot-label="">Wholesale lots only</span>
              <span className="text-duv-faint-ink">{lotCount}</span>
            </a>
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <p id="cat-count" className="text-[13.5px] font-semibold text-duv-muted">
            Showing {all.length} of {all.length} products
          </p>
          <SortControl gridId="cat-grid" />
        </div>

        <div id="cat-grid">
          <ProductGrid items={all} />
        </div>

        <p
          id="cat-empty"
          hidden
          className="mt-4 rounded-[26px] bg-white p-10 text-center text-duv-muted ring-1 ring-ink/8"
        >
          Nothing matches that filter.{" "}
          <a href={`/shop/${category}`} className="font-bold text-iris underline underline-offset-4">
            Show everything
          </a>
        </p>
      </div>
    </>
  );
}
