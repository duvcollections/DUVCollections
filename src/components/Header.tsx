"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Mark";
import { useCart } from "@/lib/cart";
import { site, money } from "@/lib/site";

export type NavLink = { href: string; label: string };

/**
 * Nav links arrive from the server layout rather than being derived here.
 *
 * Which categories are worth linking to depends on whether they contain any
 * products, and that is a database question — one a client component cannot
 * ask. Passing the finished list down keeps the "hide an empty category" rule
 * in one place instead of duplicating it per component.
 */
export function Header({ nav }: { nav: NavLink[] }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { count, ready } = useCart();
  const path = usePathname();

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <>
      {/* Standing promise bar — shipping terms stated before anyone clicks a product */}
      <div className="bg-iris text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 text-center text-[12.5px] font-semibold sm:justify-between">
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>Free US shipping over {money(site.policy.freeShippingThreshold)} on parcels under 2 lb</span>
            <span aria-hidden="true" className="hidden text-lime md:inline">✦</span>
            <span className="hidden md:inline">Ships from Texas</span>
            <span aria-hidden="true" className="hidden text-lime md:inline">✦</span>
            <span className="hidden md:inline">{site.policy.returnWindowDays}-day returns</span>
          </p>
          {/* Where people go when they are anxious about a parcel. */}
          <Link href="/orders" className="hidden font-bold text-lime underline decoration-2 underline-offset-4 hover:text-white sm:inline">
            Track your order
          </Link>
        </div>
      </div>

      <header
        className={`sticky top-0 z-50 border-b transition-colors duration-300 ${
          scrolled ? "border-white/10 bg-ink/85 backdrop-blur-xl" : "border-transparent bg-ink"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="shrink-0" aria-label="DUV Collections — home">
            <Logo reversed />
          </Link>

          <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Product categories">
            {nav.map((n) => {
              const active = path === n.href || path.startsWith(n.href + "/");
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative rounded-full px-3.5 py-2 text-[14px] font-semibold transition-colors ${
                    active ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/8 hover:text-white"
                  }`}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>

          <form action="/search" role="search" className="ml-auto hidden max-w-xs flex-1 md:block">
            <label htmlFor="q-desktop" className="sr-only">
              Search products
            </label>
            <div className="relative">
              <svg viewBox="0 0 20 20" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" aria-hidden="true">
                <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="m13 13 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                id="q-desktop"
                name="q"
                type="search"
                placeholder="Search film, chains, shades…"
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
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            className="shrink-0 rounded-full border border-white/15 px-4 py-2.5 text-[14px] font-bold text-white lg:hidden"
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>

        {open && (
          <div id="mobile-nav" className="border-t border-white/10 bg-ink lg:hidden">
            <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
              <form action="/search" role="search" className="mb-3 md:hidden">
                <label htmlFor="q-mobile" className="sr-only">
                  Search products
                </label>
                <input
                  id="q-mobile"
                  name="q"
                  type="search"
                  placeholder="Search products…"
                  className="w-full rounded-full border border-white/12 bg-white/8 px-4 py-3 text-[15px] text-white placeholder:text-white/45 focus:border-lime focus:outline-none"
                />
              </form>
              <nav className="flex flex-col" aria-label="Product categories">
                {nav.map((n) => (
                  <Link
                    key={n.href}
                    href={n.href}
                    onClick={() => setOpen(false)}
                    className="border-b border-white/10 py-3.5 font-display text-[19px] font-bold text-white"
                  >
                    {n.label}
                  </Link>
                ))}
                <Link href="/orders" onClick={() => setOpen(false)} className="py-3.5 text-[15px] font-semibold text-lime">
                  Track your order
                </Link>
              </nav>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
