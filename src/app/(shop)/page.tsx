import Link from "next/link";
import Image from "next/image";
import { Reveal } from "@/components/Reveal";
import { CountUp } from "@/components/CountUp";
import { CategoryArt } from "@/components/BrandArt";
import { photoUrls } from "@/components/ProductImage";
import { HeroStage } from "@/components/home/HeroStage";
import { Showcase, type ShowcaseItem } from "@/components/home/Showcase";
import { ProductTile } from "@/components/home/ProductTile";
import { Tilt } from "@/components/home/Tilt";
import { GrowIn, Parallax, ProgressLine, ScrollRail, WordReveal } from "@/components/home/ScrollFx";
import {
  byCategory,
  getProducts,
  priceRange,
  subcategoryLabels,
  visibleCategories,
  type Product,
} from "@/lib/catalog";
import { money, site } from "@/lib/site";

/**
 * Rendered per request, not prerendered at build time.
 *
 * D1 is only reachable through the Cloudflare request context. At build time
 * `getCloudflareContext()` throws and the catalogue falls back to the seed
 * JSON, which has no photographs and no live stock — so a prerendered page
 * would bake in the seed forever. The data has to be read where the binding
 * exists, so the render has to happen there too.
 */
export const dynamic = "force-dynamic";

/** In order of preference. Anything without a photo is skipped. */
const TRENDING = [
  "DTF-ROLL-30-100",
  "SG-LOCS",
  "BJ100PAIR",
  "HTP-DARK-100",
  "PND003",
  "DTF-GLIT-A3-GOLD",
  "BJ001",
  "DTF-POWDER-500",
  "SG-AIRFORCE",
  "ER001",
];
const HERO = ["BJ001", "SG-LOCS", "DTF-GLIT-A3-GOLD", "PEN001", "DTF-ROLL-30-100"];
const SHOWCASE = ["SG-AIRFORCE", "PEN001", "DTF-ROLL-30-100", "BJ002"];

const hasPhotos = (p: Product, n = 1) => photoUrls(p.sku, p.images).length >= n;

/** Picks products by SKU in order, then tops up from the rest if some are missing. */
function pick(all: Product[], skus: string[], n: number, minPhotos = 1): Product[] {
  const chosen = skus
    .map((s) => all.find((p) => p.sku === s))
    .filter((p): p is Product => Boolean(p) && hasPhotos(p as Product, minPhotos));
  for (const p of all) {
    if (chosen.length >= n) break;
    if (!chosen.includes(p) && hasPhotos(p, minPhotos)) chosen.push(p);
  }
  return chosen.slice(0, n);
}

export default async function Home() {
  const products = await getProducts();

  // Products ticked "Featured" in admin take over this rail; until there are
  // enough of them, it falls back to the hand-picked trending list.
  const featured = products.filter((p) => p.featured);
  const useFeatured = featured.length >= 4;
  const trending = useFeatured ? featured.slice(0, 8) : pick(products, TRENDING, 8);
  const heroProducts = pick(products, HERO, 3);
  const heroPhotos = heroProducts.map((p) => {
    const ph = photoUrls(p.sku, p.images);
    return { front: ph[0], back: ph[1] };
  });

  const showcase: ShowcaseItem[] = pick(products, SHOWCASE, 4, 2).map((p) => {
    const ph = photoUrls(p.sku, p.images);
    return {
      sku: p.sku,
      slug: p.slug,
      title: p.title,
      price: money(p.price),
      label: subcategoryLabels[p.subcategory] ?? p.subcategory,
      points: p.highlights,
      front: ph[0],
      back: ph[1],
    };
  });

  const cats = await Promise.all(
    (await visibleCategories()).map(async (c) => {
      const inCat = await byCategory(c.id);
      const shot = inCat.find((x) => photoUrls(x.sku, x.images).length > 0);
      return {
        ...c,
        count: inCat.length,
        min: (await priceRange(c.id)).min,
        cover: shot ? photoUrls(shot.sku, shot.images)[0] : null,
        coverAlt: shot ? shot.title : "",
      };
    }),
  );

  const ticker = [
    `Free US shipping over ${money(site.policy.freeShippingThreshold)}`,
    `${site.policy.returnWindowDays}-day returns`,
    "Secure checkout by Stripe",
    `${site.external.ebayOrders} orders shipped`,
    `${site.external.ebayFeedback} feedback`,
    "Family-run, ships from Texas",
  ];

  const catColors = ["#38D2FF", "#FFC34D", "#FF4F6E", "#9C8CFF"];

  return (
    <>
      {/* ================================================================ HERO */}
      <section className="relative isolate overflow-hidden bg-ink text-white">
        {/* Shop-window lighting: a soft spotlight over the display, not a starfield. */}
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_42%_55%_at_72%_12%,rgba(255,255,255,0.13),transparent_70%)]"
          aria-hidden="true"
        />
        <div className="aura -left-32 top-10 h-[420px] w-[420px] bg-iris/35" aria-hidden="true" />
        <div className="aura right-[-120px] top-[30%] h-[380px] w-[380px] bg-flame/30" aria-hidden="true" />
        <div className="aura bottom-[-160px] left-[35%] h-[300px] w-[300px] bg-sky/20" aria-hidden="true" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-4 pb-16 pt-14 sm:px-6 lg:min-h-[calc(100vh-7rem)] lg:grid-cols-[1fr_1.05fr] lg:gap-4 lg:pb-24 lg:pt-10">
          <div className="relative z-10">
            <Reveal y={12}>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/8 px-3.5 py-1.5 text-[12.5px] font-semibold text-white/85 ring-1 ring-white/12">
                <span className="h-2 w-2 animate-pulse rounded-full bg-lime" aria-hidden="true" />
                {products.length} products in stock · ships from Texas
              </p>
            </Reveal>

            <Reveal delay={80}>
              <h1 className="mt-6 font-display text-[clamp(3rem,8vw,6.25rem)] font-extrabold leading-[0.92] tracking-[-0.045em]">
                Print it.
                <br />
                Wear it.
                <br />
                <span className="text-spectrum">Gift it.</span>
              </h1>
            </Reveal>

            <Reveal delay={160}>
              <p className="mt-7 max-w-[52ch] text-[17px] leading-relaxed text-on-ink sm:text-[18px]">
                DTF supplies that press clean, gold-plated jewelry that shines, and shades for every
                day — from a family-run US store with {site.external.ebayOrders} happy orders behind it.
              </p>
            </Reveal>

            <Reveal delay={240}>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/shop" className="btn btn-lime">
                  Shop all {products.length} products <span aria-hidden="true">→</span>
                </Link>
                <Link href="/custom-printing" className="btn btn-ghost-ink">
                  Custom printing
                </Link>
              </div>
            </Reveal>

            <Reveal delay={320}>
              <dl className="mt-10 flex flex-wrap gap-x-8 gap-y-4 text-[13.5px]">
                {[
                  [site.external.ebayFeedback, "eBay feedback"],
                  [site.external.ebayOrders, "orders shipped"],
                  [`${site.policy.returnWindowDays} days`, "easy returns"],
                ].map(([v, l]) => (
                  <div key={l}>
                    <dt className="sr-only">{l}</dt>
                    <dd>
                      <span className="block font-display text-[22px] font-extrabold text-white">{v}</span>
                      <span className="text-on-ink">{l}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>

          <div className="relative h-[360px] sm:h-[460px] lg:h-[640px]">
            <HeroStage photos={heroPhotos} alts={heroProducts.map((p) => p.title)} />
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-5 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40 lg:flex" aria-hidden="true">
          Scroll
          <span className="h-9 w-[1.5px] animate-pulse bg-gradient-to-b from-white/50 to-transparent" />
        </div>
      </section>

      {/* ============================================================== TICKER */}
      <div className="relative z-10 -mt-4 overflow-hidden py-4">
      <div className="marquee -rotate-[1.2deg] scale-[1.03] border-y-2 border-ink bg-lime py-3.5 text-ink" aria-label="Store promises">
        {[0, 1].map((k) => (
          <div key={k} className="marquee-track" aria-hidden={k === 1}>
            {ticker.map((t) => (
              <span key={t} className="flex items-center gap-10 whitespace-nowrap font-display text-[19px] font-extrabold tracking-[-0.02em]">
                {t}
                <span className="text-flame-deep" aria-hidden="true">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
      </div>

      {/* ========================================================== CATEGORIES */}
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-24 sm:px-6">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-flame-ink">Shop by world</p>
              <h2 className="mt-3 max-w-[16ch] font-display text-[clamp(2.2rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-ink">
                Three shelves. Everything on them is in stock.
              </h2>
            </div>
            <Link href="/shop" className="btn btn-ink">
              Browse everything
            </Link>
          </div>
        </Reveal>

        <ul className="mt-14 grid gap-6 md:grid-cols-3">
          {cats.map((c, i) => (
            <li key={c.id}>
              <Parallax speed={[0.1, 0.35, 0.2][i % 3]}>
                <Reveal delay={i * 90}>
                  <Tilt className="rounded-[30px]" max={9}>
                    <Link
                      href={`/shop/${c.id}`}
                      className="group relative flex h-[460px] flex-col overflow-hidden rounded-[30px] bg-ink p-7 text-white ring-1 ring-ink/10"
                    >
                      <div className="absolute inset-0">
                        {c.cover ? (
                          <Image
                            src={c.cover}
                            alt=""
                            fill
                            sizes="(max-width: 768px) 100vw, 420px"
                            className="object-cover opacity-90 transition-transform duration-700 group-hover:scale-[1.07]"
                          />
                        ) : (
                          <CategoryArt id={c.id} className="h-full w-full" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/0" />
                      </div>

                      <span
                        className="pop relative self-start rounded-full px-3 py-1 text-[11.5px] font-bold uppercase tracking-[0.12em] text-ink"
                        style={{ background: catColors[i % catColors.length] }}
                      >
                        {c.count} products
                      </span>

                      <div className="pop relative mt-auto">
                        <h3 className="font-display text-[34px] font-extrabold leading-none tracking-[-0.035em]">
                          {c.name}
                        </h3>
                        <p className="mt-3 max-w-[32ch] text-[14.5px] leading-relaxed text-white/75">{c.blurb}</p>
                        <p className="mt-6 flex items-center justify-between text-[14px] font-bold">
                          <span>From {money(c.min)}</span>
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink transition-transform duration-300 group-hover:rotate-[-45deg]">
                            →
                          </span>
                        </p>
                      </div>
                    </Link>
                  </Tilt>
                </Reveal>
              </Parallax>
            </li>
          ))}
        </ul>
      </section>

      {/* =========================================================== STATEMENT */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <WordReveal
          className="font-display text-[clamp(1.75rem,4.2vw,3.4rem)] font-extrabold leading-[1.08] tracking-[-0.035em] text-ink"
          text={`We only sell what we'd use ourselves — film that peels clean at the temperature it promises, gold plating priced honestly, and parcels that leave Texas within ${site.policy.handlingDays}.`}
        />
      </section>

      {/* ============================================================ TRENDING */}
      <div className="bg-mist py-20 lg:py-0">
        <ScrollRail
          header={
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-iris">{useFeatured ? "Featured" : "Trending now"}</p>
                <h2 className="mt-3 font-display text-[clamp(2.2rem,5vw,3.75rem)] font-extrabold leading-none tracking-[-0.04em] text-ink">
                  {useFeatured ? "Hand-picked for you" : <>What everyone&apos;s adding to cart</>}
                </h2>
              </div>
              <Link href={useFeatured ? "/featured" : "/shop"} className="text-[15px] font-bold text-ink underline decoration-flame decoration-[3px] underline-offset-[6px] hover:text-iris">
                {useFeatured ? `See all ${featured.length} featured` : `View all ${products.length}`}
              </Link>
            </div>
          }
        >
          {trending.map((p) => (
            <div key={p.sku} className="w-[74vw] shrink-0 snap-start sm:w-[300px] lg:w-[320px]">
              <ProductTile p={p} className="h-full" />
            </div>
          ))}
        </ScrollRail>
      </div>

      {/* ============================================================ SHOWCASE */}
      {showcase.length > 0 && (
        <section className="relative isolate overflow-hidden bg-ink py-24 text-white lg:py-32">
          <div className="aura left-[-10%] top-[20%] h-[360px] w-[360px] bg-iris/30" aria-hidden="true" />
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal>
              <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-lime">Turn it over</p>
              <h2 className="mt-3 max-w-[18ch] font-display text-[clamp(2.2rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
                See both sides <span className="text-spectrum">before you buy.</span>
              </h2>
              <p className="mt-5 max-w-[56ch] text-[16px] leading-relaxed text-on-ink">
                Grab a card and spin it. The front and the back are our own photos of the item that
                ships — no renders, no stock images.
              </p>
            </Reveal>
            <div className="mt-14">
              <Showcase items={showcase} />
            </div>
          </div>
        </section>
      )}

      {/* =============================================================== STATS */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {[
            { n: 1900, suffix: "+", label: "orders shipped", note: "On eBay as DUV Prints and Gifts USA, since 2023.", bg: "bg-iris", fg: "text-white", sub: "text-white/75" },
            { n: 100, suffix: "%", label: "positive feedback", note: "Across every one of those orders.", bg: "bg-lime", fg: "text-ink", sub: "text-ink/70" },
            { n: products.length, suffix: "", label: "products in stock", note: "Counted live as this page loaded.", bg: "bg-ink", fg: "text-white", sub: "text-on-ink" },
            { n: site.policy.freeShippingThreshold, prefix: "$", label: "for free shipping", note: "Live carrier rates below that, quoted by ZIP in your cart.", bg: "bg-flame-deep", fg: "text-white", sub: "text-white/80" },
          ].map((s, i) => (
            <li key={s.label}>
              <Reveal delay={i * 80}>
                <Tilt className="rounded-[28px]" max={7}>
                  <div className={`flex h-[190px] flex-col justify-between rounded-[24px] p-5 sm:h-[230px] sm:rounded-[28px] sm:p-7 ${s.bg} ${s.fg}`}>
                    <p className="pop font-display text-[40px] font-extrabold leading-none tracking-[-0.045em] tabular-nums sm:text-[56px]">
                      <CountUp value={s.n} prefix={s.prefix ?? ""} suffix={s.suffix ?? ""} />
                    </p>
                    <div className="pop">
                      <p className="text-[15px] font-bold">{s.label}</p>
                      <p className={`mt-1 hidden text-[13px] leading-relaxed sm:block ${s.sub}`}>{s.note}</p>
                    </div>
                  </div>
                </Tilt>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* =============================================================== WHY US */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-3">
          {[
            {
              t: "We run this stock ourselves",
              b: "The films and powders here are the ones in our own press room. When something stops behaving, it comes off the site.",
              c: "#6246FF",
            },
            {
              t: "One order, one parcel",
              b: "Supplies and jewelry ship together from the same shelf in Texas — one tracking number instead of three.",
              c: "#FF4F6E",
            },
            {
              t: "Priced for resale where it counts",
              b: "Wholesale lots are costed for a market stall or a counter. Single pieces are for gifting. Both are marked plainly.",
              c: "#FFC34D",
            },
          ].map((x, i) => (
            <Reveal key={x.t} delay={i * 90}>
              <div className="group relative h-full overflow-hidden rounded-[28px] bg-white p-8 ring-1 ring-ink/8">
                <span
                  className="absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-25 blur-2xl transition-transform duration-700 group-hover:scale-150"
                  style={{ background: x.c }}
                  aria-hidden="true"
                />
                <span className="font-display text-[14px] font-extrabold" style={{ color: x.c === "#FFC34D" ? "#9A6400" : x.c }}>
                  0{i + 1}
                </span>
                <h3 className="mt-5 font-display text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-ink">{x.t}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-duv-muted">{x.b}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ===================================================== CUSTOM PRINTING */}
      <section className="px-3 sm:px-5">
        <GrowIn className="relative isolate mx-auto max-w-[1400px] overflow-hidden bg-ink text-white">
          <div className="bg-grid-ink absolute inset-0" aria-hidden="true" />
          <div className="aura right-[-10%] top-[-10%] h-[380px] w-[380px] bg-flame/35" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-7xl gap-14 px-6 py-20 sm:px-10 lg:grid-cols-[1fr_1fr] lg:py-28">
            <Reveal>
              <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-gold">Custom printing</p>
              <h2 className="mt-4 max-w-[14ch] font-display text-[clamp(2.2rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
                Your artwork, <span className="text-spectrum">pressed properly.</span>
              </h2>
              <p className="mt-6 max-w-[48ch] text-[16px] leading-relaxed text-on-ink">
                Sublimation and DTF on our blanks or yours. You get a written price and a digital
                proof before anything touches a heat press.
              </p>
              <Link href="/custom-printing" className="btn btn-lime mt-9">
                Request a quote <span aria-hidden="true">→</span>
              </Link>
            </Reveal>

            <ol className="relative space-y-9 pl-12">
              <ProgressLine className="left-[15px]" />
              {[
                ["Send artwork", "PNG, JPG, PDF, AI or SVG. We'll tell you if it won't hold up at size."],
                ["Get a quote", "Written price and turnaround, usually within one business day."],
                ["Approve a proof", "A digital proof for sign-off. Nothing is pressed until you say yes."],
                ["We print and ship", "Tracking emailed the moment the label is bought."],
              ].map(([t, b], i) => (
                <li key={t} className="relative">
                  <span className="absolute -left-12 top-0 flex h-[33px] w-[33px] items-center justify-center rounded-full bg-ink-2 font-display text-[13px] font-extrabold text-lime ring-2 ring-white/15">
                    {i + 1}
                  </span>
                  <Reveal delay={i * 70}>
                    <h3 className="font-display text-[21px] font-extrabold tracking-[-0.02em]">{t}</h3>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-on-ink">{b}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </GrowIn>
      </section>
    </>
  );
}
