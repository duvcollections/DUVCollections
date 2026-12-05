import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { CartProvider } from "@/lib/cart";
import { getProducts, visibleCategories, subcategoryLabels, onSale, availability } from "@/lib/catalog";
import { publishedPosts } from "@/lib/blog";
import { publishedHome } from "@/lib/site-content";
import type { Menu } from "@/components/Header";
import { site } from "@/lib/site";
import { Analytics } from "@/components/Analytics";
import { photoUrls } from "@/components/ProductImage";

/**
 * Organization structured data. This is what lets Google show your business
 * name, logo and contact details rather than guessing them — and it is one of
 * the things small stores almost always skip.
 */
const orgLd = {
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  name: site.name,
  legalName: site.legalName,
  url: site.url,
  logo: `${site.url}/brand/icon/duv-mark-512.png`,
  email: site.contact.support,
  foundingDate: site.founded,
  areaServed: "US",
  currenciesAccepted: "USD",
  paymentAccepted: "Credit Card, Debit Card, Apple Pay, Google Pay",
  sameAs: [site.external.ebay],
};

/**
 * Every storefront route renders per request. Do not remove this.
 *
 * Statically prerendered pages under this layout (/cart, /custom-printing,
 * /faq, ...) sent Next's client router into an endless prefetch loop on the
 * live Cloudflare deployment: an open tab re-requested `?_rsc=` for those two
 * routes ~50 times a second, forever. On 2026-12-04 that burned through the
 * Workers daily request quota (~250k requests from a single browser) and took
 * the store offline. Dynamic routes never showed the problem, so the fix is to
 * make every shop route dynamic. The cost is one Worker invocation per page
 * view, which the paid plan covers many times over.
 */
export const dynamic = "force-dynamic";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  // Only the fields the cart needs — the full catalogue never ships to the browser.
  // Only categories that actually contain something get a nav link — see
  // visibleCategories. A shopper should never click through to an empty shelf.
  const products = await getProducts();
  const [cats, posts, home] = await Promise.all([visibleCategories(), publishedPosts(1), publishedHome()]);
  const menu: Menu = {
    categories: cats.map((c) => {
      const inCat = products.filter((p) => p.category === c.id);
      const subs = new Map<string, number>();
      for (const p of inCat) subs.set(p.subcategory, (subs.get(p.subcategory) ?? 0) + 1);
      return {
        id: c.id,
        name: c.name,
        blurb: c.blurb,
        href: `/shop/${c.id}`,
        count: inCat.length,
        subs: [...subs.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([id, n]) => ({ label: subcategoryLabels[id] ?? id, href: `/shop/${c.id}?sub=${id}`, count: n })),
      };
    }),
    saleCount: products.filter(onSale).length,
    featuredCount: products.filter((p) => p.featured).length,
    hasBlog: posts.length > 0,
  };

  const catalog = products.map((p) => ({
    sku: p.sku,
    slug: p.slug,
    title: p.title,
    price: p.price,
    category: p.category,
    art: p.art,
    // Needed to price shipping in the cart. Without it every item looks like
    // the 4 oz default and a six-pound roll quotes as a pendant.
    shipWeightOz: p.shipWeightOz ?? 4,
    image: photoUrls(p.sku, p.images)[0],
    inStock: availability(p) !== "out-of-stock",
  }));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }}
      />
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <CartProvider catalog={catalog}>
        <Header menu={menu} promo={home.promoBar.text} />
        <main id="main">{children}</main>
        <Footer />
        <ChatWidget />
      </CartProvider>
      <Analytics />
    </>
  );
}
