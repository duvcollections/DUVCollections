import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductImage, hasPhoto, photoUrls } from "@/components/ProductImage";
import { PhotoViewer } from "@/components/PhotoViewer";
import { AddToCart } from "@/components/AddToCart";
import { WishButton } from "@/components/WishButton";
import { StockAlert } from "@/components/StockAlert";
import { Stars } from "@/components/Stars";
import { approvedReviews, publicName } from "@/lib/reviews";
import { ProductGrid } from "@/components/ProductCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { TrackView } from "@/components/TrackView";
import { bySlug, getCategory, related, subLabel, availability, onSale, percentOff } from "@/lib/catalog";
import { site, money } from "@/lib/site";
import { quoteShipping } from "@/lib/shipping-rates";


/**
 * Rendered per request, not prerendered at build time.
 *
 * D1 is only reachable through the Cloudflare request context. At build time
 * `getCloudflareContext()` throws, `getDb()` returns null, and `allProducts()`
 * quietly falls back to the seed JSON — which has no photographs, no live
 * stock and no cost prices. A prerendered page therefore bakes in the seed and
 * shows it forever, which is exactly the bug where five saved image URLs sat
 * correctly in D1 and never appeared on the product page.
 *
 * `revalidate` alone could not fix that: the first render still happened at
 * build time against the seed, and re-rendering later still produced a page
 * built from whatever the build saw. The data has to be read where the
 * binding exists, so the render has to happen there too.
 *
 * The cost is one Worker invocation per uncached page view. Cloudflare's free
 * tier allows 100k/day and the CDN still absorbs repeat hits within the
 * cache window below, so this stays comfortably inside budget.
 */
export const dynamic = "force-dynamic";

type Params = { slug: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const p = await bySlug(slug);
  if (!p) return {};
  return {
    title: p.seoTitle,
    description: p.metaDescription,
    keywords: p.keywords,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: {
      type: "website",
      title: p.seoTitle,
      description: p.metaDescription,
      url: `${site.url}/product/${p.slug}`,
      // The photo is what a shared link actually shows in a feed or a chat.
      // Only absolute URLs work here — a relative path renders as no preview
      // at all rather than as a broken image, so the omission is easy to miss.
      ...(() => {
        const shots = photoUrls(p.sku, p.images).map((u) => (u.startsWith("http") ? u : site.url + u));
        return shots.length ? { images: shots.slice(0, 4) } : {};
      })(),
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const p = await bySlug(slug);
  if (!p) notFound();

  const cat = (await getCategory(p.category)) ?? { id: p.category, name: subLabel(p.category), short: subLabel(p.category) };
  // Absolute URLs, whichever source they came from.
  const photos = photoUrls(p.sku, p.images);
  // This item on its own, priced exactly as checkout will price it: by
  // weight, free only when it is over the threshold AND light enough.
  const ship = quoteShipping([{ sku: p.sku, qty: 1 }], [p], p.price);
  const avail = availability(p);

  // Product structured data — this is what puts your price and availability
  // into Google's results instead of a bare blue link.
  const rv = await approvedReviews(p.sku);
  // Google doesn't allow review markup built from another site's reviews, so
  // structured data only carries reviews written here; eBay feedback still shows on the page.
  const own = rv.reviews.filter((r) => r.source === "site");
  const ownAvg = own.length ? own.reduce((s, r) => s + r.rating, 0) / own.length : 0;

  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.title,
    sku: p.sku,
    description: p.description,
    // Google requires an absolute URL here, and rejects a Product offer that
    // has no image at all. Listing every photo lets it pick the best crop.
    ...(photos.length ? { image: photos.map((u) => (u.startsWith("http") ? u : site.url + u)) } : {}),
    brand: { "@type": "Brand", name: site.name },
    mpn: p.mpn,
    ...(p.upc ? { gtin12: p.upc } : {}),
    category: cat.name,
    ...(own.length > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: ownAvg.toFixed(1),
            reviewCount: own.length,
          },
          review: own.slice(0, 5).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: publicName(r.name) },
            datePublished: r.createdAt.slice(0, 10),
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
            ...(r.title ? { name: r.title } : {}),
            reviewBody: r.body,
          })),
        }
      : {}),
    offers: {
      "@type": "Offer",
      url: `${site.url}/product/${p.slug}`,
      priceCurrency: "USD",
      price: p.price.toFixed(2),
      availability:
        avail === "out-of-stock"
          ? "https://schema.org/OutOfStock"
          : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: site.legalName },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: {
          "@type": "MonetaryAmount",
          value: ship.amount / 100,
          currency: "USD",
        },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "US",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: site.policy.returnWindowDays,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/ReturnShippingFees",
      },
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
      />
      <TrackView event="Product viewed" props={{ sku: p.sku, category: p.category }} />
      <Breadcrumbs
        trail={[
          { href: "/", label: "Home" },
          { href: "/shop", label: "Shop" },
          { href: `/shop/${p.category}`, label: cat.name },
          { label: p.title },
        ]}
      />

      <div className="grid gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
        <div className="lg:sticky lg:top-24 lg:self-start">
          {/* Real photographs get the gallery; everything else keeps the
              illustrated placeholder, which is still the honest default. */}
          {photos.length > 0 ? (
            <PhotoViewer images={photos} title={p.title} />
          ) : (
            <ProductImage
              sku={p.sku}
              category={p.category}
              art={p.art}
              title={p.title}
              productImages={p.images}
              priority
              className="aspect-square rounded-[32px] ring-1 ring-ink/8"
            />
          )}
          {!hasPhoto(p.sku, p.images) && (
            <p className="mt-3 text-center text-[12.5px] text-duv-faint-ink">
              Illustration — photography in progress. Specifications below are accurate.
            </p>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/shop/${p.category}`}
              className="rounded-full bg-ink px-3 py-1 text-[11.5px] font-bold uppercase tracking-[0.1em] text-white hover:bg-iris"
            >
              {subLabel(p.subcategory)}
            </Link>
            {p.wholesale && (
              <span className="rounded-full bg-lime px-3 py-1 text-[11.5px] font-bold uppercase tracking-[0.1em] text-ink">
                Wholesale lot
              </span>
            )}
            <span className="text-[12px] font-semibold text-duv-faint-ink">SKU {p.sku}</span>
          </div>

          <h1 className="mt-4 text-balance font-display text-[clamp(1.9rem,4vw,3rem)] font-extrabold leading-[1.02] tracking-[-0.035em] text-ink">
            {p.title}
          </h1>
          {rv.count > 0 && (
            <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-[14px] font-semibold text-ink hover:text-iris">
              <Stars value={rv.average} />
              {rv.average.toFixed(1)} · {rv.count} review{rv.count === 1 ? "" : "s"}
            </a>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className={`font-display text-[44px] font-extrabold leading-none tracking-[-0.04em] tabular-nums ${onSale(p) ? "text-flame-ink" : "text-ink"}`}>
              {money(p.price)}
            </span>
            {onSale(p) && (
              <>
                <s className="text-[20px] font-semibold tabular-nums text-duv-faint-ink">
                  <span className="sr-only">was </span>
                  {money(p.compareAtPrice as number)}
                </s>
                <span className="rounded-full bg-flame px-3 py-1.5 text-[12.5px] font-extrabold text-white">
                  Save {money((p.compareAtPrice as number) - p.price)} ({percentOff(p)}%)
                </span>
              </>
            )}
            {avail === "out-of-stock" ? (
              <span className="rounded-full bg-mist px-3 py-1.5 text-[12.5px] font-bold text-duv-muted">
                Out of stock
              </span>
            ) : avail === "low-stock" ? (
              <span className="rounded-full bg-flame/12 px-3 py-1.5 text-[12.5px] font-bold text-flame-ink">
                Only {p.stock} left
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-duv-green-ink/[0.07] px-3 py-1.5 text-[12.5px] font-bold text-[#0b6331]">
                <span className="h-1.5 w-1.5 rounded-full bg-duv-green-ink" aria-hidden="true" />
                In stock, ships from Texas
              </span>
            )}
          </div>

          <p className="mt-6 text-[16px] leading-relaxed text-duv-muted">{p.description}</p>

          {p.highlights.length > 0 && (
            <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {p.highlights.map((h) => (
                <li key={h} className="flex gap-2.5 rounded-2xl bg-white px-4 py-3 text-[14px] leading-snug text-ink ring-1 ring-ink/8">
                  <span aria-hidden="true" className="mt-0.5 font-bold text-flame-ink">✓</span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}

          {p.goodFor && (
            <p className="mt-5 rounded-2xl bg-mist px-4 py-3.5 text-[14px] text-ink/80">
              <span className="font-bold text-ink">Good for:</span> {p.goodFor}
            </p>
          )}

          {avail === "out-of-stock" ? (
            <div className="mt-8 space-y-3">
              <StockAlert sku={p.sku} />
              <WishButton sku={p.sku} title={p.title} />
            </div>
          ) : (
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <AddToCart sku={p.sku} className="btn btn-flame min-w-[220px] !py-4 !text-[16px]" />
              <WishButton sku={p.sku} title={p.title} />
              <Link href="/cart" className="btn border border-ink/15 bg-white text-ink hover:border-iris hover:text-iris">
                View cart
              </Link>
            </div>
          )}

          {/* Everything a buyer needs to know before committing, stated up front */}
          <ul className="mt-8 grid gap-3 sm:grid-cols-3">
            <li className="rounded-[20px] bg-white p-4 ring-1 ring-ink/8">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-iris">Shipping</p>
              <p className="mt-1.5 text-[14px] font-bold text-ink">
                {ship.free ? "Free US shipping" : "Live rates at checkout"}
              </p>
              <p className="mt-1 text-[12.5px] leading-snug text-duv-muted">
                {ship.free
                  ? "On this item, to any US address."
                  : `Enter your ZIP in the cart. Free once your order reaches ${money(site.policy.freeShippingThreshold)}.`}
              </p>
            </li>
            <li className="rounded-[20px] bg-white p-4 ring-1 ring-ink/8">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-flame-ink">Dispatch</p>
              <p className="mt-1.5 text-[14px] font-bold text-ink">{site.policy.handlingDays}</p>
              <p className="mt-1 text-[12.5px] leading-snug text-duv-muted">Then {site.policy.deliveryEstimate}.</p>
            </li>
            <li className="rounded-[20px] bg-white p-4 ring-1 ring-ink/8">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-duv-green-ink">Returns</p>
              <p className="mt-1.5 text-[14px] font-bold text-ink">{site.policy.returnWindowDays} days</p>
              <p className="mt-1 text-[12.5px] leading-snug text-duv-muted">
                <Link className="text-iris underline underline-offset-2" href="/policies/returns">
                  Read the policy
                </Link>
              </p>
            </li>
          </ul>

          <details open className="group mt-8 rounded-[24px] bg-white ring-1 ring-ink/8">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-display text-[18px] font-extrabold tracking-[-0.02em] text-ink">
              Specifications
              <span className="text-duv-muted transition-transform group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <dl className="grid gap-x-8 px-5 pb-4 sm:grid-cols-2">
              {Object.entries({
                ...p.specs,
                "Item number": p.mpn,
                ...(p.upc ? { UPC: p.upc } : {}),
                "Ship weight": `${p.shipWeightOz} oz`,
                Condition: "New",
              }).map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-4 border-t border-duv-line py-2.5">
                  <dt className="text-[13.5px] text-duv-muted">{k}</dt>
                  <dd className="text-right text-[13.5px] font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </details>
        </div>
      </div>

      <section id="reviews" className="mt-20 scroll-mt-28">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-[clamp(1.6rem,3.5vw,2.4rem)] font-extrabold leading-none tracking-[-0.035em] text-ink">
            Reviews
          </h2>
          {rv.count > 0 && (
            <p className="flex items-center gap-2 text-[15px] font-semibold">
              <Stars value={rv.average} size={20} /> {rv.average.toFixed(1)} out of 5 · {rv.count} review{rv.count === 1 ? "" : "s"} from verified buyers
            </p>
          )}
        </div>
        {rv.count === 0 ? (
          <p className="mt-5 rounded-[24px] bg-white p-6 text-[14.5px] text-duv-muted ring-1 ring-ink/8">
            No reviews yet. Bought this? You&rsquo;ll find a review link on your{" "}
            <Link href="/orders" className="font-semibold text-iris underline underline-offset-4">order page</Link>.
          </p>
        ) : (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {rv.reviews.slice(0, 10).map((r) => (
              <li key={r.id} className="rounded-[24px] bg-white p-6 ring-1 ring-ink/8">
                <Stars value={r.rating} />
                {r.title && <p className="mt-3 font-display text-[17px] font-extrabold tracking-tight">{r.title}</p>}
                <p className="mt-2 whitespace-pre-line text-[14.5px] leading-relaxed text-ink/85">{r.body}</p>
                <p className="mt-4 text-[12.5px] text-duv-faint-ink">
                  {publicName(r.name)} · {r.source === "ebay" ? "Verified eBay buyer" : "Verified buyer"} ·{" "}
                  {new Date(r.createdAt.replace(" ", "T") + "Z").toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "America/Chicago" })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-24">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-[clamp(1.8rem,4vw,2.75rem)] font-extrabold leading-none tracking-[-0.035em] text-ink">
            You might also need
          </h2>
          <Link
            href={`/shop/${p.category}`}
            className="text-[14.5px] font-bold text-ink underline decoration-flame decoration-[3px] underline-offset-[6px] hover:text-iris"
          >
            More {cat.name.toLowerCase()}
          </Link>
        </div>
        <ProductGrid items={await related(p)} />
      </section>
    </div>
  );
}
