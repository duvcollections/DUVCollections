import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { ProductGrid } from "@/components/ProductCard";
import { getProducts, onSale, percentOff } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Sale",
  description: "Current deals at DUV Collections — genuine markdowns on printing supplies, jewelry and more.",
  alternates: { canonical: "/sale" },
};

export default async function SalePage() {
  // Biggest discount first: the reason someone opened this page.
  const items = (await getProducts()).filter(onSale).sort((a, b) => percentOff(b) - percentOff(a));
  return (
    <>
      <PageHeader
        eyebrow="Sale"
        title="Deals worth"
        accent="grabbing."
        lede={
          items.length
            ? `${items.length} product${items.length === 1 ? "" : "s"} marked down right now. Prices shown are the sale prices; the crossed-out figure is what it sold for before.`
            : "Nothing is on sale right now — check back soon."
        }
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        {items.length ? (
          <ProductGrid items={items} />
        ) : (
          <p className="rounded-[26px] bg-white p-10 text-center text-duv-muted ring-1 ring-ink/8">
            No deals today. <Link href="/featured" className="font-bold text-iris underline underline-offset-4">See featured products</Link> instead.
          </p>
        )}
      </div>
    </>
  );
}
