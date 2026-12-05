import { ProductTile } from "@/components/home/ProductTile";
import { Reveal } from "@/components/Reveal";
import type { Product } from "@/lib/catalog";

/** One product, as a tilting store tile. Kept as a named export for existing imports. */
export function ProductCard({ p }: { p: Product }) {
  return <ProductTile p={p} className="h-full" />;
}

export function ProductGrid({ items }: { items: Product[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-[26px] bg-white p-10 text-center text-duv-muted ring-1 ring-ink/8">
        Nothing here yet.
      </p>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
      {items.map((p, i) => (
        <li
          key={p.sku}
          // Read by the category filter, which hides non-matching cards in the
          // browser rather than asking the server to render a filtered list.
          data-sub={p.subcategory}
          data-lot={p.wholesale ? "1" : "0"}
          // Read by <SortControl>, which reorders cards with CSS `order`.
          data-price={p.price}
          data-title={p.title}
          data-index={i}
        >
          <Reveal delay={(i % 4) * 60} className="h-full">
            <ProductCard p={p} />
          </Reveal>
        </li>
      ))}
    </ul>
  );
}
