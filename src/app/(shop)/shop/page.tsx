import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { SortControl } from "@/components/SortControl";
import { photoUrls } from "@/components/ProductImage";
import { PageHeader } from "@/components/PageHeader";
import { ProductGrid } from "@/components/ProductCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { getProducts, visibleCategories, byCategory } from "@/lib/catalog";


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

export const metadata: Metadata = {
  title: "Shop all products",
  description:
    "The full DUV Collections catalogue — printing supplies, jewelry, sunglasses, men's collection, gifts and more.",
};

export default async function ShopAll() {
  const products = await getProducts();
  const cats = await Promise.all(
    (await visibleCategories()).map(async (c) => {
      const inCat = await byCategory(c.id);
      const shot = inCat.find((x) => photoUrls(x.sku, x.images).length > 0);
      return { ...c, count: inCat.length, cover: shot ? photoUrls(shot.sku, shot.images)[0] : null };
    }),
  );

  return (
    <>
      <PageHeader
        eyebrow="Shop"
        title="Everything we"
        accent="stock."
        lede={`All ${products.length} products, priced in US dollars and shipped from Texas. What you see is what appears at checkout, plus shipping and any sales tax.`}
      >
        <ul className="mt-9 flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none]">
          {cats.map((c) => (
            <li key={c.id} className="shrink-0">
              <Link
                href={`/shop/${c.id}`}
                className="group flex items-center gap-3 rounded-full bg-white/8 py-1.5 pl-1.5 pr-5 ring-1 ring-white/12 transition-colors hover:bg-white/14 hover:ring-lime/60"
              >
                <span className="relative h-11 w-11 overflow-hidden rounded-full bg-white">
                  {c.cover && <Image src={c.cover} alt="" fill sizes="44px" className="object-cover" />}
                </span>
                <span className="text-[14.5px] font-bold text-white">
                  {c.name}
                  <span className="ml-2 text-[13px] font-semibold text-on-ink">{c.count}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </PageHeader>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <Breadcrumbs trail={[{ href: "/", label: "Home" }, { label: "Shop" }]} />

        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[14px] font-semibold text-duv-muted">
            <span className="font-display text-[22px] font-extrabold text-ink">{products.length}</span> products
          </p>
          <SortControl gridId="shop-grid" />
        </div>

        <div id="shop-grid">
          <ProductGrid items={products} />
        </div>
      </div>
    </>
  );
}
