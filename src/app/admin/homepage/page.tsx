import type { Metadata } from "next";
import { draftHome } from "@/lib/site-content";
import { getProducts } from "@/lib/catalog";
import { HomeEditor } from "./HomeEditor";

export const metadata: Metadata = { title: "Homepage" };

export default async function HomepageAdmin() {
  const [{ config, hasDraft, meta }, products] = await Promise.all([draftHome(), getProducts()]);
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Homepage</h1>
      <p className="mt-1 text-[14px] text-duv-muted">
        Edit the promo bar, hero and every section. Save &amp; preview to check it, then publish.
      </p>
      <HomeEditor
        initial={config}
        hasDraft={hasDraft}
        publishedAt={meta?.published_at ?? null}
        skus={products.map((p) => ({ sku: p.sku, title: p.title }))}
      />
    </>
  );
}
