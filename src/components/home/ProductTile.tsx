import Link from "next/link";
import Image from "next/image";
import { Tilt } from "./Tilt";
import { AddToCart } from "@/components/AddToCart";
import { ProductImage, photoUrls } from "@/components/ProductImage";
import { availability, subcategoryLabels, type Product } from "@/lib/catalog";
import { money } from "@/lib/site";

/**
 * Homepage product tile: tilts in 3D under the pointer, and swaps to the
 * product's second photo on hover so a shopper sees two angles without
 * clicking. Products without photography fall back to the shared
 * illustration, exactly as the rest of the shop does.
 */
export function ProductTile({ p, className = "" }: { p: Product; className?: string }) {
  const photos = photoUrls(p.sku, p.images);
  const a = availability(p);

  return (
    <Tilt className={`group rounded-[26px] ${className}`} max={8}>
      <article className="relative flex h-full flex-col overflow-hidden rounded-[26px] bg-white ring-1 ring-ink/8 shadow-[var(--shadow-card)] transition-shadow duration-300 group-hover:shadow-[var(--shadow-lift)]">
        <Link href={`/product/${p.slug}`} className="relative block aspect-square overflow-hidden bg-white" aria-label={p.title}>
          {photos[0] ? (
            <>
              <Image
                src={photos[0]}
                alt={p.title}
                fill
                sizes="(max-width: 640px) 70vw, 300px"
                className={`object-contain p-4 transition duration-500 group-hover:scale-[1.04] ${
                  photos[1] ? "group-hover:opacity-0" : ""
                }`}
              />
              {photos[1] && (
                <Image
                  src={photos[1]}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 70vw, 300px"
                  className="object-contain p-4 opacity-0 transition duration-500 group-hover:scale-[1.04] group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <ProductImage
              sku={p.sku}
              category={p.category}
              art={p.art}
              productImages={p.images}
              title={p.title}
              className="h-full w-full"
            />
          )}

          <span className="pop absolute left-3 top-3 rounded-full bg-ink px-3 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-white">
            {subcategoryLabels[p.subcategory] ?? p.subcategory}
          </span>
          {p.wholesale && (
            <span className="pop absolute right-3 top-3 rounded-full bg-lime px-3 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-ink">
              Wholesale lot
            </span>
          )}
        </Link>

        <div className="flex flex-1 flex-col gap-3 p-5">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">
            <Link href={`/product/${p.slug}`} className="hover:text-iris">
              {p.title}
            </Link>
          </h3>
          <div className="mt-auto flex items-center justify-between gap-3">
            <span className="font-display text-[22px] font-extrabold tracking-[-0.02em] tabular-nums text-ink">
              {money(p.price)}
            </span>
            <span
              className={`text-[12px] font-semibold ${
                a === "out-of-stock" ? "text-duv-faint-ink" : a === "low-stock" ? "text-flame-ink" : "text-duv-green-ink"
              }`}
            >
              {a === "out-of-stock" ? "Sold out" : a === "low-stock" ? `Only ${p.stock} left` : "In stock"}
            </span>
          </div>
          <AddToCart
            sku={p.sku}
            className="w-full rounded-full bg-ink px-4 py-3 text-[13.5px] font-bold text-white transition-colors hover:bg-iris"
          />
        </div>
      </article>
    </Tilt>
  );
}
