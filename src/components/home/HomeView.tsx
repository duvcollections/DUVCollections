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
import { Banner } from "@/components/home/Banner";
import {
  GrowIn,
  Parallax,
  ProgressLine,
  ScrollRail,
  WordReveal,
} from "@/components/home/ScrollFx";
import {
  byCategory,
  getProducts,
  onSale,
  priceRange,
  subcategoryLabels,
  visibleCategories,
  type Product,
} from "@/lib/catalog";
import { isLive, nowMs, type HomeConfig, type Section } from "@/lib/home-config";
import { money, site } from "@/lib/site";
import { monthYear, storeReviews, storeReviewStats } from "@/lib/store-reviews";

/** Our default picks for the "trending" product row, in order of preference. */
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

const hasPhotos = (p: Product, n = 1) => photoUrls(p.sku, p.images).length >= n;

/** Picks products by SKU in order, then tops up from the rest if some are missing. */
function pick(
  all: Product[],
  skus: string[],
  n: number,
  minPhotos = 1,
): Product[] {
  const chosen = skus
    .map((s) => all.find((p) => p.sku === s.trim().toUpperCase()))
    .filter(
      (p): p is Product => Boolean(p) && hasPhotos(p as Product, minPhotos),
    );
  for (const p of all) {
    if (chosen.length >= n) break;
    if (!chosen.includes(p) && hasPhotos(p, minPhotos)) chosen.push(p);
  }
  return chosen.slice(0, n);
}

/** "See both sides before you buy." → the last few words get the gradient. */
function splitAccent(title: string) {
  const words = title.trim().split(/\s+/);
  if (words.length < 3) return title;
  const cut = Math.max(1, words.length - Math.ceil(words.length / 3));
  return (
    <>
      {words.slice(0, cut).join(" ")}{" "}
      <span className="text-spectrum">{words.slice(cut).join(" ")}</span>
    </>
  );
}

/**
 * The homepage, drawn from a HomeConfig. The live site passes the published
 * config; /preview passes the draft. Sections render in the saved order, and
 * hidden or out-of-schedule ones are skipped.
 */
export async function HomeView({
  cfg,
  now,
}: {
  cfg: HomeConfig;
  now?: number;
}) {
  const at = now ?? nowMs();
  const products = await getProducts();
  const fill = (s: string) => s.replaceAll("{count}", String(products.length));
  const headLines = cfg.hero.headline
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const heroProducts = pick(products, cfg.hero.skus, 3);
  const heroPhotos = heroProducts.map((p) => {
    const ph = photoUrls(p.sku, p.images);
    return { front: ph[0], back: ph[1] };
  });

  const live = cfg.sections.filter((s) => isLive(s, at));
  const needCats = live.some((s) => s.type === "categories");
  const cats = needCats
    ? await Promise.all(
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
      )
    : [];

  const needReviews = live.some((s) => s.type === "reviews");
  const [rv, rvStats] = needReviews
    ? await Promise.all([storeReviews({ perPage: 6 }), storeReviewStats()])
    : [{ reviews: [], total: 0 }, { total: 0, positive: 0, neutral: 0, negative: 0 }];

  const catColors = ["#38D2FF", "#FFC34D", "#FF4F6E", "#9C8CFF"];

  function railFor(s: Extract<Section, { type: "products" }>) {
    if (s.source === "featured") {
      const items = products.filter((p) => p.featured).slice(0, 12);
      return { items, href: "/featured", linkLabel: "See all featured" };
    }
    if (s.source === "sale") {
      const items = products.filter(onSale).slice(0, 12);
      return { items, href: "/sale", linkLabel: "See every deal" };
    }
    if (s.source === "skus") {
      const items = s.skus
        .map((k) => products.find((p) => p.sku === k.trim().toUpperCase()))
        .filter((p): p is Product => Boolean(p));
      return { items, href: "/shop", linkLabel: `View all ${products.length}` };
    }
    // Trending: ticked Featured products first (once there are four), else our picks.
    const featured = products.filter((p) => p.featured);
    const items =
      featured.length >= 4 ? featured.slice(0, 8) : pick(products, TRENDING, 8);
    return { items, href: "/shop", linkLabel: `View all ${products.length}` };
  }

  function render(s: Section) {
    switch (s.type) {
      case "categories":
        return (
          <section className="mx-auto max-w-7xl px-4 pb-10 pt-24 sm:px-6">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                  <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-flame-ink">
                    {s.eyebrow}
                  </p>
                  <h2 className="mt-3 max-w-[16ch] font-display text-[clamp(2.2rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-ink">
                    {s.title}
                  </h2>
                </div>
                <Link href="/shop" className="btn btn-ink">
                  Browse everything
                </Link>
              </div>
            </Reveal>

            <ul className="mt-14 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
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
                              <CategoryArt
                                id={c.id}
                                className="h-full w-full"
                              />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/0" />
                          </div>

                          <span
                            className="pop relative self-start rounded-full px-3 py-1 text-[11.5px] font-bold uppercase tracking-[0.12em] text-ink"
                            style={{
                              background: catColors[i % catColors.length],
                            }}
                          >
                            {c.count} products
                          </span>

                          <div className="pop relative mt-auto">
                            <h3 className="font-display text-[34px] font-extrabold leading-none tracking-[-0.035em]">
                              {c.name}
                            </h3>
                            <p className="mt-3 max-w-[32ch] text-[14.5px] leading-relaxed text-white/75">
                              {c.blurb}
                            </p>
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
        );
      case "statement":
        return (
          <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
            <WordReveal
              className="font-display text-[clamp(1.75rem,4.2vw,3.4rem)] font-extrabold leading-[1.08] tracking-[-0.035em] text-ink"
              text={s.text}
            />
          </section>
        );
      case "products": {
        const rail = railFor(s);
        if (rail.items.length === 0) return null;
        return (
          <div className="bg-mist py-20 lg:py-0">
            <ScrollRail
              header={
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-iris">
                      {s.eyebrow}
                    </p>
                    <h2 className="mt-3 font-display text-[clamp(2.2rem,5vw,3.75rem)] font-extrabold leading-none tracking-[-0.04em] text-ink">
                      {s.title}
                    </h2>
                  </div>
                  <Link
                    href={rail.href}
                    className="text-[15px] font-bold text-ink underline decoration-flame decoration-[3px] underline-offset-[6px] hover:text-iris"
                  >
                    {rail.linkLabel}
                  </Link>
                </div>
              }
            >
              {rail.items.map((p) => (
                <div
                  key={p.sku}
                  className="w-[74vw] shrink-0 snap-start sm:w-[300px] lg:w-[320px]"
                >
                  <ProductTile p={p} className="h-full" />
                </div>
              ))}
            </ScrollRail>
          </div>
        );
      }
      case "showcase": {
        const showcase: ShowcaseItem[] = pick(products, s.skus, 4, 2).map(
          (p) => {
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
          },
        );
        return (
          <>
            {showcase.length > 0 && (
              <section className="relative isolate overflow-hidden bg-ink py-24 text-white lg:py-32">
                <div
                  className="aura left-[-10%] top-[20%] h-[360px] w-[360px] bg-iris/30"
                  aria-hidden="true"
                />
                <div className="mx-auto max-w-7xl px-4 sm:px-6">
                  <Reveal>
                    <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-lime">
                      {s.eyebrow}
                    </p>
                    <h2 className="mt-3 max-w-[18ch] font-display text-[clamp(2.2rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
                      {splitAccent(s.title)}
                    </h2>
                    <p className="mt-5 max-w-[56ch] text-[16px] leading-relaxed text-on-ink">
                      {s.body}
                    </p>
                  </Reveal>
                  <div className="mt-14">
                    <Showcase items={showcase} />
                  </div>
                </div>
              </section>
            )}
          </>
        );
      }
      case "reviews":
        if (rv.reviews.length === 0) return null;
        return (
          <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                  <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-flame-ink">{s.eyebrow}</p>
                  <h2 className="mt-3 max-w-[18ch] font-display text-[clamp(2rem,4.5vw,3.25rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-ink">
                    {s.title}
                  </h2>
                  {rvStats.total > 0 && (
                    <p className="mt-3 text-[15px] font-semibold text-duv-muted">
                      {Math.round((rvStats.positive / rvStats.total) * 1000) / 10}% positive across {rvStats.total.toLocaleString("en-US")} written reviews
                    </p>
                  )}
                </div>
                <Link href="/reviews" className="btn btn-ink">
                  Read all reviews
                </Link>
              </div>
            </Reveal>
            <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {rv.reviews.map((r, i) => (
                <li key={r.id}>
                  <Reveal delay={i * 60}>
                    <figure className="flex h-full flex-col rounded-[24px] bg-white p-6 ring-1 ring-ink/8">
                      <blockquote className="flex-1 text-[15.5px] leading-relaxed text-ink/90">&ldquo;{r.comment}&rdquo;</blockquote>
                      <figcaption className="mt-4 text-[12.5px] text-duv-faint-ink">
                        {r.buyer} · Verified eBay buyer{r.leftAt ? ` · ${monthYear(r.leftAt)}` : ""}
                        {r.productSlug && (
                          <>
                            {" · "}
                            <Link href={`/product/${r.productSlug}`} className="font-semibold text-iris underline underline-offset-4">
                              {r.productTitle}
                            </Link>
                          </>
                        )}
                      </figcaption>
                    </figure>
                  </Reveal>
                </li>
              ))}
            </ul>
          </section>
        );
      case "stats":
        return (
          <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
            <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {[
                {
                  n: 1900,
                  suffix: "+",
                  label: "orders shipped",
                  note: "On eBay as DUV Prints and Gifts USA, since 2023.",
                  bg: "bg-iris",
                  fg: "text-white",
                  sub: "text-white",
                },
                {
                  n: 100,
                  suffix: "%",
                  label: "positive feedback",
                  note: "Across every one of those orders.",
                  bg: "bg-lime",
                  fg: "text-ink",
                  sub: "text-ink/70",
                },
                {
                  n: products.length,
                  suffix: "",
                  label: "products in stock",
                  note: "Counted live as this page loaded.",
                  bg: "bg-ink",
                  fg: "text-white",
                  sub: "text-on-ink",
                },
                {
                  n: site.policy.freeShippingThreshold,
                  prefix: "$",
                  label: "for free shipping",
                  note: "Live carrier rates below that, quoted by ZIP in your cart.",
                  bg: "bg-flame-ink",
                  fg: "text-white",
                  sub: "text-white",
                },
              ].map((s, i) => (
                <li key={s.label}>
                  <Reveal delay={i * 80}>
                    <Tilt className="rounded-[28px]" max={7}>
                      <div
                        className={`flex h-[190px] flex-col justify-between rounded-[24px] p-5 sm:h-[230px] sm:rounded-[28px] sm:p-7 ${s.bg} ${s.fg}`}
                      >
                        <p className="pop font-display text-[40px] font-extrabold leading-none tracking-[-0.045em] tabular-nums sm:text-[56px]">
                          <CountUp
                            value={s.n}
                            prefix={s.prefix ?? ""}
                            suffix={s.suffix ?? ""}
                          />
                        </p>
                        <div className="pop">
                          <p className="text-[15px] font-bold">{s.label}</p>
                          <p
                            className={`mt-1 hidden text-[13px] leading-relaxed sm:block ${s.sub}`}
                          >
                            {s.note}
                          </p>
                        </div>
                      </div>
                    </Tilt>
                  </Reveal>
                </li>
              ))}
            </ul>
          </section>
        );
      case "why":
        return (
          <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
            <div className="grid gap-5 lg:grid-cols-3">
              {s.items
                .map((it, i) => ({
                  ...it,
                  c: ["#6246FF", "#FF4F6E", "#FFC34D"][i % 3],
                }))
                .map((x, i) => (
                  <Reveal key={x.t} delay={i * 90}>
                    <div className="group relative h-full overflow-hidden rounded-[28px] bg-white p-8 ring-1 ring-ink/8">
                      <span
                        className="absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-25 blur-2xl transition-transform duration-700 group-hover:scale-150"
                        style={{ background: x.c }}
                        aria-hidden="true"
                      />
                      <span
                        className="font-display text-[14px] font-extrabold"
                        style={{ color: x.c === "#FFC34D" ? "#9A6400" : x.c === "#FF4F6E" ? "#C81A41" : x.c }}
                      >
                        0{i + 1}
                      </span>
                      <h3 className="mt-5 font-display text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-ink">
                        {x.t}
                      </h3>
                      <p className="mt-3 text-[15px] leading-relaxed text-duv-muted">
                        {x.b}
                      </p>
                    </div>
                  </Reveal>
                ))}
            </div>
          </section>
        );
      case "custom":
        return (
          <section className="px-3 sm:px-5">
            <GrowIn className="relative isolate mx-auto max-w-[1400px] overflow-hidden bg-ink text-white">
              <div
                className="bg-grid-ink absolute inset-0"
                aria-hidden="true"
              />
              <div
                className="aura right-[-10%] top-[-10%] h-[380px] w-[380px] bg-flame/35"
                aria-hidden="true"
              />
              <div className="relative mx-auto grid max-w-7xl gap-14 px-6 py-20 sm:px-10 lg:grid-cols-[1fr_1fr] lg:py-28">
                <Reveal>
                  <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-gold">
                    {s.eyebrow}
                  </p>
                  <h2 className="mt-4 max-w-[14ch] font-display text-[clamp(2.2rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
                    {splitAccent(s.title)}
                  </h2>
                  <p className="mt-6 max-w-[48ch] text-[16px] leading-relaxed text-on-ink">
                    {s.body}
                  </p>
                  <Link href="/custom-printing" className="btn btn-lime mt-9">
                    Request a quote <span aria-hidden="true">→</span>
                  </Link>
                </Reveal>

                <ol className="relative space-y-9 pl-12">
                  <ProgressLine className="left-[15px]" />
                  {[
                    [
                      "Send artwork",
                      "PNG, JPG, PDF, AI or SVG. We'll tell you if it won't hold up at size.",
                    ],
                    [
                      "Get a quote",
                      "Written price and turnaround, usually within one business day.",
                    ],
                    [
                      "Approve a proof",
                      "A digital proof for sign-off. Nothing is pressed until you say yes.",
                    ],
                    [
                      "We print and ship",
                      "Tracking emailed the moment the label is bought.",
                    ],
                  ].map(([t, b], i) => (
                    <li key={t} className="relative">
                      <span className="absolute -left-12 top-0 flex h-[33px] w-[33px] items-center justify-center rounded-full bg-ink-2 font-display text-[13px] font-extrabold text-lime ring-2 ring-white/15">
                        {i + 1}
                      </span>
                      <Reveal delay={i * 70}>
                        <h3 className="font-display text-[21px] font-extrabold tracking-[-0.02em]">
                          {t}
                        </h3>
                        <p className="mt-1.5 text-[14.5px] leading-relaxed text-on-ink">
                          {b}
                        </p>
                      </Reveal>
                    </li>
                  ))}
                </ol>
              </div>
            </GrowIn>
          </section>
        );
      case "banner":
        return <Banner s={s} />;
    }
  }

  return (
    <>
      {/* ================================================================ HERO */}
      <section className="relative isolate overflow-hidden bg-ink text-white">
        {/* Shop-window lighting: a soft spotlight over the display, not a starfield. */}
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_42%_55%_at_72%_12%,rgba(255,255,255,0.13),transparent_70%)]"
          aria-hidden="true"
        />
        <div
          className="aura -left-32 top-10 h-[420px] w-[420px] bg-iris/35"
          aria-hidden="true"
        />
        <div
          className="aura right-[-120px] top-[30%] h-[380px] w-[380px] bg-flame/30"
          aria-hidden="true"
        />
        <div
          className="aura bottom-[-160px] left-[35%] h-[300px] w-[300px] bg-sky/20"
          aria-hidden="true"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-4 pb-16 pt-14 sm:px-6 lg:min-h-[calc(100vh-7rem)] lg:grid-cols-[1fr_1.05fr] lg:gap-4 lg:pb-24 lg:pt-10">
          <div className="relative z-10">
            <Reveal y={12}>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/8 px-3.5 py-1.5 text-[12.5px] font-semibold text-white/85 ring-1 ring-white/12">
                <span
                  className="h-2 w-2 animate-pulse rounded-full bg-lime"
                  aria-hidden="true"
                />
                {fill(cfg.hero.badge)}
              </p>
            </Reveal>

            <Reveal delay={80}>
              <h1 className="mt-6 font-display text-[clamp(3rem,8vw,6.25rem)] font-extrabold leading-[0.92] tracking-[-0.045em]">
                {headLines.map((l, i) =>
                  i === headLines.length - 1 ? (
                    <span key={i} className="text-spectrum">
                      {l}
                    </span>
                  ) : (
                    <span key={i}>
                      {l}
                      <br />
                    </span>
                  ),
                )}
              </h1>
            </Reveal>

            <Reveal delay={160}>
              <p className="mt-7 max-w-[52ch] text-[17px] leading-relaxed text-on-ink sm:text-[18px]">
                {fill(cfg.hero.sub)}
              </p>
            </Reveal>

            <Reveal delay={240}>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                {cfg.hero.ctaLabel && (
                  <Link
                    href={cfg.hero.ctaHref || "/shop"}
                    className="btn btn-lime"
                  >
                    {fill(cfg.hero.ctaLabel)} <span aria-hidden="true">→</span>
                  </Link>
                )}
                {cfg.hero.cta2Label && (
                  <Link
                    href={cfg.hero.cta2Href || "/custom-printing"}
                    className="btn btn-ghost-ink"
                  >
                    {fill(cfg.hero.cta2Label)}
                  </Link>
                )}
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
                      <span className="block font-display text-[22px] font-extrabold text-white">
                        {v}
                      </span>
                      <span className="text-on-ink">{l}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>

          <div className="relative h-[360px] sm:h-[460px] lg:h-[640px]">
            <HeroStage
              photos={heroPhotos}
              alts={heroProducts.map((p) => p.title)}
            />
          </div>
        </div>

        <div
          className="pointer-events-none absolute bottom-5 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40 lg:flex"
          aria-hidden="true"
        >
          Scroll
          <span className="h-9 w-[1.5px] animate-pulse bg-gradient-to-b from-white/50 to-transparent" />
        </div>
      </section>

      {/* ============================================================== TICKER */}
      <div className="relative z-10 -mt-4 overflow-hidden py-4">
        <div
          className="marquee -rotate-[1.2deg] scale-[1.03] border-y-2 border-ink bg-lime py-3.5 text-ink"
          aria-label="Store promises"
        >
          {[0, 1].map((k) => (
            <div key={k} className="marquee-track" aria-hidden={k === 1}>
              {cfg.ticker.map((t) => (
                <span
                  key={t}
                  className="flex items-center gap-10 whitespace-nowrap font-display text-[19px] font-extrabold tracking-[-0.02em]"
                >
                  {t}
                  <span className="text-flame-deep" aria-hidden="true">
                    ✦
                  </span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {live.map((s) => (
        <div key={s.id} data-section={s.type}>
          {render(s)}
        </div>
      ))}
    </>
  );
}
