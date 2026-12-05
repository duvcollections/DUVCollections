import Link from "next/link";
import Image from "next/image";
import { Tilt } from "./Tilt";
import { AddToCart } from "@/components/AddToCart";
import { WishButton } from "@/components/WishButton";
import { ProductImage, photoUrls } from "@/components/ProductImage";
import { availability, onSale, percentOff, subcategoryLabels, type Product } from "@/lib/catalog";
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
        {/* The heart sits over the photo but outside its link: a button may not live inside an anchor. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 aspect-square">
          <span className="pointer-events-auto absolute bottom-2.5 right-2.5 sm:bottom-3 sm:right-3">
            <WishButton sku={p.sku} title={p.title} floating />
          </span>
        </div>
        <Link href={`/product/${p.slug}`} className="relative block aspect-square overflow-hidden bg-white" aria-label={p.title}>
          {photos[0] ? (
            <>
              <Image
                src={photos[0]}
                alt={p.title}
                fill
                sizes="(max-width: 640px) 70vw, 300px"
                className={`object-contain p-3 transition sm:p-4 duration-500 group-hover:scale-[1.04] ${
                  photos[1] ? "group-hover:opacity-0" : ""
                }`}
              />
              {photos[1] && (
                <Image
                  src={photos[1]}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 70vw, 300px"
                  className="object-contain p-3 opacity-0 sm:p-4 transition duration-500 group-hover:scale-[1.04] group-hover:opacity-100"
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

          <span className="pop absolute left-2.5 top-2.5 rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-white sm:left-3 sm:top-3 sm:px-3 sm:text-[11px]">
            {subcategoryLabels[p.subcategory] ?? p.subcategory}
          </span>
          {onSale(p) && (
            <span className="pop absolute right-2.5 top-2.5 rounded-full bg-flame px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white sm:right-3 sm:top-3 sm:px-3 sm:text-[11px]">
              −{percentOff(p)}%
            </span>
          )}
          {p.wholesale && (
            <span className="pop absolute bottom-2.5 left-2.5 rounded-full bg-lime px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-ink sm:bottom-3 sm:left-3 sm:px-3 sm:text-[11px]">
              Wholesale lot
            </span>
          )}
        </Link>

        <div className="flex flex-1 flex-col gap-2.5 p-3.5 sm:gap-3 sm:p-5">
          <h3 className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-ink sm:text-[15px]">
            <Link href={`/product/${p.slug}`} className="hover:text-iris">
              {p.title}
            </Link>
          </h3>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
            <span className="flex items-baseline gap-2">
              <span className={`font-display text-[18px] font-extrabold tracking-[-0.02em] tabular-nums sm:text-[22px] ${onSale(p) ? "text-flame-ink" : "text-ink"}`}>
                {money(p.price)}
              </span>
              {onSale(p) && (
                <s className="text-[12.5px] font-semibold tabular-nums text-duv-faint-ink sm:text-[13.5px]">
                  <span className="sr-only">was </span>
                  {money(p.compareAtPrice as number)}
                </s>
              )}
            </span>
            <span
              className={`text-[11.5px] font-semibold sm:text-[12px] ${
                a === "out-of-stock" ? "text-duv-faint-ink" : a === "low-stock" ? "text-flame-ink" : "text-duv-green-ink"
              }`}
            >
              {a === "out-of-stock" ? "Sold out" : a === "low-stock" ? `Only ${p.stock} left` : "In stock"}
            </span>
          </div>
          <AddToCart
            sku={p.sku}
            className="w-full rounded-full bg-ink px-3 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-iris sm:py-3 sm:text-[13.5px]"
          />
        </div>
      </article>
    </Tilt>
  );
}
