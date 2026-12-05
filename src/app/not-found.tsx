import Link from "next/link";
import { Logo } from "@/components/Mark";
import { categories } from "@/lib/catalog";
import { site } from "@/lib/site";

/**
 * Global 404 — deliberately self-contained.
 *
 * This lives outside the (shop) route group, because an unmatched URL has no
 * segment to inherit a layout from. It could import the real Header and Footer,
 * and the first version did — but Next serialises the not-found tree into the
 * RSC payload of *every* page, so that pulled the cart provider and the entire
 * catalogue onto the admin dashboard and every static page along with it.
 *
 * So this page brings a plain masthead instead: no cart, no client components,
 * no catalogue query. `categories` is a static constant, not a lookup.
 */
export default function NotFound() {
  return (
    <>
      <header className="border-b border-white/10 bg-ink">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" aria-label={`${site.name} — home`}>
            <Logo reversed />
          </Link>
          <Link
            href="/shop"
            className="rounded-full bg-lime px-5 py-2.5 text-[14px] font-bold text-ink transition-colors hover:bg-white"
          >
            Shop
          </Link>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <p className="font-display text-[clamp(6rem,18vw,12rem)] font-extrabold leading-none tracking-[-0.06em] text-spectrum">404</p>
        <h1 className="mt-2 max-w-[20ch] text-balance font-display text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] text-ink sm:text-5xl">
          That page isn&rsquo;t here
        </h1>
        <p className="mt-4 max-w-[62ch] text-[17px] leading-relaxed text-duv-muted">
          The link may be old, or the product may have sold out and been removed. Here is where
          most people were heading.
        </p>

        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/shop", label: "Everything we stock" },
            ...categories.map((c) => ({ href: `/shop/${c.id}`, label: c.name })),
          ].map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="lift block rounded-[22px] bg-white ring-1 ring-ink/8 p-6 font-display text-[17px] font-extrabold tracking-[-0.02em] hover:text-iris"
              >
                {l.label} <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-10 text-[14.5px] text-duv-muted">
          Looking for an order?{" "}
          <Link
            href="/orders"
            className="font-bold text-iris underline decoration-2 underline-offset-4 hover:text-flame-ink"
          >
            Track it here
          </Link>
          , or email{" "}
          <a
            href={`mailto:${site.contact.support}`}
            className="font-bold text-iris underline decoration-2 underline-offset-4 hover:text-flame-ink"
          >
            {site.contact.support}
          </a>
          .
        </p>
      </main>
    </>
  );
}
