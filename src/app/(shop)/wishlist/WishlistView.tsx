"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";
import { toggleWish, useWishlist } from "@/lib/wishlist";
import { money } from "@/lib/site";

export function WishlistView() {
  const skus = useWishlist();
  const { catalog, add, ready } = useCart();
  const items = skus.map((s) => catalog.find((p) => p.sku === s)).filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (!ready) return null;
  if (items.length === 0) {
    return (
      <div className="rounded-[28px] bg-white p-10 text-center ring-1 ring-ink/8">
        <p className="font-display text-2xl font-extrabold">Nothing saved yet</p>
        <p className="mt-2 text-duv-muted">Tap the heart on any product to keep it here for later.</p>
        <Link href="/shop" className="btn btn-ink mt-6">Start browsing</Link>
      </div>
    );
  }
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14.5px] text-duv-muted">{items.length} saved · kept on this device</p>
        <button
          type="button"
          onClick={() => items.forEach((p) => add(p.sku, 1))}
          className="btn btn-ink"
        >
          Add all to cart
        </button>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((p) => (
          <li key={p.sku} className="flex gap-4 rounded-[24px] bg-white p-4 ring-1 ring-ink/8">
            <Link href={`/product/${p.slug}`} className="shrink-0">
              {p.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.image.startsWith("/products/") ? p.image.replace(/\.webp$/, "-sm.webp") : p.image} alt="" className="h-24 w-24 rounded-2xl bg-mist object-contain" />
              ) : (
                <span className="block h-24 w-24 rounded-2xl bg-mist" />
              )}
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <Link href={`/product/${p.slug}`} className="line-clamp-2 text-[14.5px] font-semibold leading-snug hover:text-iris">{p.title}</Link>
              <p className="mt-1 font-display text-[18px] font-extrabold">{money(p.price)}</p>
              <div className="mt-auto flex items-center gap-3 pt-2">
                <button type="button" onClick={() => add(p.sku, 1)} className="rounded-full bg-ink px-4 py-2 text-[13px] font-bold text-white hover:bg-iris">
                  Add to cart
                </button>
                <button type="button" onClick={() => toggleWish(p.sku)} className="text-[12.5px] font-bold text-duv-muted underline underline-offset-4 hover:text-flame-ink">
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
