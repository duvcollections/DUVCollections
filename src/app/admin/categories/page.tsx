import type { Metadata } from "next";
import { allProducts, getCategories, subLabel, CATEGORY_THEMES } from "@/lib/catalog";
import { CategoryManager, type CategoryItem } from "./CategoryManager";

export const metadata: Metadata = { title: "Categories" };
export const dynamic = "force-dynamic";

export default async function CategoriesAdmin() {
  const [cats, products] = await Promise.all([getCategories(), allProducts()]);
  const items: CategoryItem[] = cats.map((c) => {
    const inCat = products.filter((p) => p.category === c.id && !p.archived);
    const subs = new Map<string, number>();
    for (const p of inCat) subs.set(p.subcategory, (subs.get(p.subcategory) ?? 0) + 1);
    return {
      id: c.id,
      name: c.name,
      short: c.short,
      blurb: c.blurb,
      long: c.long,
      theme: c.theme,
      hidden: c.hidden,
      count: inCat.length,
      subs: [...subs.entries()].map(([id, n]) => ({ label: subLabel(id), n })),
    };
  });
  const themes = Object.entries(CATEGORY_THEMES).map(([id, t]) => ({ id, label: t.label, accent: t.accent }));

  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Categories</h1>
      <p className="mt-1 max-w-3xl text-[14px] text-duv-muted">
        The departments in the shop menu, homepage and footer. A category appears in the shop as soon as it has a live
        product. Put products in it from each product&rsquo;s page; sub-sections (like &ldquo;Caps&rdquo;) come from the
        product&rsquo;s Subcategory field.
      </p>
      <CategoryManager items={items} themes={themes} />
    </>
  );
}
