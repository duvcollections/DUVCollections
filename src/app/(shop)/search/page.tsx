import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { ProductGrid } from "@/components/ProductCard";
import { search } from "@/lib/catalog";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const results = await search(q);

  return (
    <>
      <PageHeader
        eyebrow="Search"
        compact
        title={q ? `Results for “${q}”` : "Search the catalogue"}
        lede={
          q
            ? `${results.length} product${results.length === 1 ? "" : "s"} matched. Try a SKU, a material, or a product type.`
            : "Search by product name, SKU, or material — try “DTF”, “gold plated”, or “CH004”."
        }
      />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <form action="/search" role="search" className="mb-10 max-w-xl rounded-[26px] bg-white p-4 ring-1 ring-ink/8 sm:p-5">
          <label htmlFor="q" className="mb-2.5 block px-1 text-[13px] font-bold text-ink">
            Search products
          </label>
          <div className="flex gap-2">
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="DTF film, chain, BJ011…"
              className="min-w-0 flex-1 rounded-full border-0 bg-mist px-5 py-3 text-[15px] text-ink ring-1 ring-ink/8 focus:ring-2 focus:ring-iris focus:outline-none"
            />
            <button
              type="submit"
              className="btn btn-ink !py-3"
            >
              Search
            </button>
          </div>
        </form>

        {q && results.length === 0 ? (
          <div className="rounded-[26px] bg-white p-10 text-center ring-1 ring-ink/8">
            <p className="font-display text-xl font-extrabold">No matches for “{q}”</p>
            <p className="mx-auto mt-2 max-w-[46ch] text-[14.5px] text-duv-muted">
              Check the spelling, or try a broader word — “film” instead of “hot peel film roll”.
              If we don&rsquo;t stock it, email{" "}
              <a className="text-iris underline underline-offset-2" href="mailto:sales@duvcollections.com">
                sales@duvcollections.com
              </a>{" "}
              and we&rsquo;ll tell you straight whether we can source it.
            </p>
          </div>
        ) : (
          <ProductGrid items={results} />
        )}
      </div>
    </>
  );
}
