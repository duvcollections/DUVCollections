import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { ProductGrid } from "@/components/ProductCard";
import { getProducts } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Featured products",
  description: "Hand-picked favourites from DUV Collections.",
  alternates: { canonical: "/featured" },
};

export default async function FeaturedPage() {
  const items = (await getProducts()).filter((p) => p.featured);
  return (
    <>
      <PageHeader
        eyebrow="Featured"
        title="Hand-picked"
        accent="favourites."
        lede="The pieces we'd point a friend to first — chosen by us, not by an algorithm."
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <ProductGrid items={items} />
      </div>
    </>
  );
}
