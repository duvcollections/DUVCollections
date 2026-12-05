"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Mark";
import { useCart } from "@/lib/cart";
import { site } from "@/lib/site";

export type MenuCategory = {
  id: string;
  name: string;
  blurb: string;
  href: string;
  count: number;
  subs: { label: string; href: string; count: number }[];
};

/**
 * Everything the menu shows, worked out on the server: which categories have
 * stock, what they contain, and whether anything is on sale or featured. A
 * client component cannot ask the database, and shoppers should never click
 * through to an empty shelf.
 */
export type Menu = {
  categories: MenuCategory[];
  saleCount: number;
  featuredCount: number;
  hasBlog: boolean;
};

export function Header({ menu, promo }: { menu: Menu; promo: string }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { count, ready } = useCart();
  const path = usePathname() ?? "";
  const megaRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // When the pointer has just opened the menu by hovering, the click that
  // follows must not immediately toggle it shut again.
  const hoverOpenedAt = useRef(0);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // Any navigation closes every menu. Adjusted during render (React's
  // recommended pattern) rather than in an effect, to avoid a second paint.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setMegaOpen(false);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!megaOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMegaOpen(false);
    const onClick = (e: MouseEvent) => {
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) setMegaOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [megaOpen]);

  // Hover opens on desktop, with a short grace period so moving the pointer
  // diagonally into the panel doesn't snap it shut.
  const hoverOpen = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (!megaOpen) hoverOpenedAt.current = Date.now();
    setMegaOpen(true);
  };
  const hoverClose = () => {
    closeTimer.current = setTimeout(() => setMegaOpen(false), 160);
  };

  const shopActive = path.startsWith("/shop");
  const links = [
    ...(menu.saleCount > 0 ? [{ href: "/sale", label: "Sale", hot: true }] : []),
    ...(menu.featuredCount > 0 ? [{ href: "/featured", label: "Featured", hot: false }] : []),
    { href: "/custom-printing", label: "Custom Printing", hot: false },
    ...(menu.hasBlog ? [{ href: "/blog", label: "Blog", hot: false }] : []),
  ];

  return (
    <>
      {/* Standing promise bar, plus the two places anxious shoppers look for. */}
      <div className="bg-iris text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-4 px-4 py-2 text-[12.5px] font-semibold sm:justify-between sm:px-6">
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>{promo}</span>
            <span aria-hidden="true" className="hidden text-lime md:inline">✦</span>
            <span className="hidden md:inline">Ships from Texas</span>
            <span aria-hidden="true" className="hidden text-lime md:inline">✦</span>
            <span className="hidden md:inline">{site.policy.returnWindowDays}-day returns</span>
          </p>
          <nav aria-label="Help" className="hidden items-center gap-4 sm:flex">
            <Link href="/orders" className="hover:text-lime">Track order</Link>
            <Link href="/wishlist" className="hover:text-lime">Wishlist</Link>
            <Link href="/account" className="hover:text-lime">Account</Link>
            <Link href="/support" className="hover:text-lime">Support</Link>
          </nav>
        </div>
      </div>

      <header
        className={`sticky top-0 z-50 border-b transition-colors duration-300 ${
          scrolled || megaOpen ? "border-white/10 bg-ink/95 backdrop-blur-xl" : "border-transparent bg-ink"
        }`}
      >
        <div ref={megaRef} onMouseLeave={hoverClose}>
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
            <Link href="/" className="shrink-0" aria-label="DUV Collections — home">
              <Logo reversed />
            </Link>

            <nav className="ml-6 hidden items-center gap-0.5 lg:flex" aria-label="Main">
              <button
                type="button"
                aria-expanded={megaOpen}
                aria-controls="mega-menu"
                onClick={() => {
                  if (Date.now() - hoverOpenedAt.current < 700) return;
                  setMegaOpen((v) => !v);
                }}
                onMouseEnter={hoverOpen}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[14px] font-semibold transition-colors ${
                  megaOpen || shopActive ? "bg-white/10 text-white" : "text-white/75 hover:bg-white/8 hover:text-white"
                }`}
              >
                Shop
                <svg viewBox="0 0 12 12" aria-hidden className={`h-3 w-3 transition-transform ${megaOpen ? "rotate-180" : ""}`}>
                  <path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {links.map((n) => {
                const active = path === n.href || path.startsWith(n.href + "/");
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    onMouseEnter={() => setMegaOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[14px] font-semibold transition-colors ${
                      active ? "bg-white/10 text-white" : "text-white/75 hover:bg-white/8 hover:text-white"
                    }`}
                  >
                    {n.hot && <span className="h-1.5 w-1.5 rounded-full bg-flame" aria-hidden />}
                    {n.label}
                  </Link>
                );
              })}
            </nav>

            <form action="/search" role="search" className="ml-auto hidden w-full max-w-[15rem] md:block">
              <label htmlFor="q-desktop" className="sr-only">Search products</label>
              <div className="relative">
                <svg viewBox="0 0 20 20" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" aria-hidden="true">
                  <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="m13 13 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <input
                  id="q-desktop"
                  name="q"
                  type="search"
                  placeholder="Search the store"
                  className="w-full rounded-full border border-white/12 bg-white/8 py-2.5 pl-10 pr-4 text-[14px] text-white placeholder:text-white/45 focus:border-lime focus:bg-white/12 focus:outline-none"
                />
              </div>
            </form>

            <Link
              href="/cart"
              className="relative ml-auto flex shrink-0 items-center gap-2 rounded-full bg-lime px-4 py-2.5 text-[14px] font-bold text-ink transition-transform hover:-translate-y-0.5 md:ml-0"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <path d="M6 8h12l-1 12H7L6 8Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Cart
              {ready && count > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] font-bold text-lime">
                  {count}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              className="shrink-0 rounded-full border border-white/15 px-4 py-2.5 text-[14px] font-bold text-white lg:hidden"
            >
              {mobileOpen ? "Close" : "Menu"}
            </button>
          </div>

          {/* ---- desktop mega menu ---- */}
          {megaOpen && (
            <div id="mega-menu" onMouseEnter={hoverOpen} className="hidden border-t border-white/10 lg:block">
              <div className="mx-auto grid max-w-7xl grid-cols-[1fr_17rem] gap-8 px-6 py-8">
                <div className="grid grid-cols-3 gap-x-8 gap-y-8">
                  {menu.categories.map((c) => (
                    <div key={c.id}>
                      <Link href={c.href} className="group inline-flex items-baseline gap-2">
                        <span className="font-display text-[17px] font-extrabold tracking-tight text-white group-hover:text-lime">
                          {c.name}
                        </span>
                        <span className="text-[12px] font-semibold text-white/45">{c.count}</span>
                      </Link>
                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-white/55">{c.blurb}</p>
                      {c.subs.length > 1 && (
                        <ul className="mt-3 space-y-1.5">
                          {c.subs.slice(0, 6).map((s) => (
                            <li key={s.href}>
                              <Link href={s.href} className="text-[13.5px] font-medium text-white/80 hover:text-lime">
                                {s.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                      <Link href={c.href} className="mt-3 inline-block text-[12.5px] font-bold text-iris-light hover:text-lime">
                        Shop all →
                      </Link>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-3">
                  {menu.saleCount > 0 && (
                    <Link href="/sale" className="group rounded-2xl bg-flame p-5 text-white">
                      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/80">On sale now</span>
                      <span className="mt-1 block font-display text-xl font-extrabold">
                        {menu.saleCount} deal{menu.saleCount === 1 ? "" : "s"} →
                      </span>
                    </Link>
                  )}
                  {menu.featuredCount > 0 && (
                    <Link href="/featured" className="group rounded-2xl bg-ink-3 p-5 text-white hover:bg-ink-2">
                      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-lime">Hand-picked</span>
                      <span className="mt-1 block font-display text-xl font-extrabold">Featured products →</span>
                    </Link>
                  )}
                  <Link href="/custom-printing" className="group rounded-2xl border border-white/12 p-5 text-white hover:border-lime">
                    <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">Made to order</span>
                    <span className="mt-1 block font-display text-xl font-extrabold">Custom printing →</span>
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ---- mobile menu ---- */}
        {mobileOpen && (
          <div id="mobile-nav" className="max-h-[calc(100dvh-7rem)] overflow-y-auto border-t border-white/10 bg-ink lg:hidden">
            <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
              <form action="/search" role="search" className="mb-4 md:hidden">
                <label htmlFor="q-mobile" className="sr-only">Search products</label>
                <input
                  id="q-mobile"
                  name="q"
                  type="search"
                  placeholder="Search the store"
                  className="w-full rounded-full border border-white/12 bg-white/8 px-4 py-3 text-[15px] text-white placeholder:text-white/45 focus:border-lime focus:outline-none"
                />
              </form>

              <p className="px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-white/45">Shop</p>
              <nav className="mt-1 flex flex-col" aria-label="Product categories">
                {menu.categories.map((c) => (
                  <details key={c.id} className="group border-b border-white/10">
                    <summary className="flex cursor-pointer list-none items-center justify-between py-3.5 font-display text-[18px] font-bold text-white">
                      {c.name}
                      <svg viewBox="0 0 12 12" aria-hidden className="h-3.5 w-3.5 text-white/60 transition-transform group-open:rotate-180">
                        <path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                    </summary>
                    <ul className="pb-3 pl-1">
                      <li>
                        <Link href={c.href} className="block py-2 text-[15px] font-bold text-lime">
                          Shop all {c.name} ({c.count})
                        </Link>
                      </li>
                      {c.subs.length > 1 &&
                        c.subs.map((s) => (
                          <li key={s.href}>
                            <Link href={s.href} className="block py-2 text-[15px] text-white/80">
                              {s.label} <span className="text-white/40">({s.count})</span>
                            </Link>
                          </li>
                        ))}
                    </ul>
                  </details>
                ))}
              </nav>

              <nav className="mt-4 grid grid-cols-2 gap-2" aria-label="More">
                {links.map((n) => (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={`rounded-2xl px-4 py-3.5 text-[15px] font-bold ${
                      n.hot ? "bg-flame text-white" : "bg-white/8 text-white"
                    }`}
                  >
                    {n.label}
                  </Link>
                ))}
                <Link href="/wishlist" className="rounded-2xl bg-white/8 px-4 py-3.5 text-[15px] font-bold text-white">
                  Wishlist
                </Link>
                <Link href="/support" className="rounded-2xl bg-white/8 px-4 py-3.5 text-[15px] font-bold text-white">
                  Support
                </Link>
                <Link href="/orders" className="rounded-2xl bg-white/8 px-4 py-3.5 text-[15px] font-bold text-lime">
                  Track order
                </Link>
                <Link href="/account" className="rounded-2xl bg-white/8 px-4 py-3.5 text-[15px] font-bold text-white">
                  Account
                </Link>
              </nav>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
