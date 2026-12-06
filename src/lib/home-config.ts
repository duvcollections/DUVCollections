import { site } from "@/lib/site";

/**
 * The editable homepage.
 *
 * Staff edit a draft in Admin → Homepage, preview it at /preview, then
 * publish. The shop only ever reads the published copy. With nothing saved
 * yet (or no database), DEFAULT_HOME is what the homepage has always shown,
 * so turning this on changes nothing until someone publishes an edit.
 */

export type Schedule = { start?: string | null; end?: string | null };

type Base = { id: string; visible: boolean } & Schedule;

export type Section =
  | (Base & { type: "categories"; eyebrow: string; title: string })
  | (Base & { type: "statement"; text: string })
  | (Base & {
      type: "products";
      eyebrow: string;
      title: string;
      /** featured: ticked in admin · sale: has a "was" price · skus: exactly these · trending: our default picks */
      source: "featured" | "sale" | "skus" | "trending";
      skus: string[];
    })
  | (Base & { type: "showcase"; eyebrow: string; title: string; body: string; skus: string[] })
  | (Base & { type: "stats" })
  | (Base & { type: "reviews"; eyebrow: string; title: string })
  | (Base & { type: "why"; items: { t: string; b: string }[] })
  | (Base & { type: "custom"; eyebrow: string; title: string; body: string })
  | (Base & {
      type: "banner";
      eyebrow: string;
      title: string;
      body: string;
      image: string;
      ctaLabel: string;
      ctaHref: string;
      theme: "flame" | "iris" | "ink" | "lime";
    });

export type SectionType = Section["type"];

export type HomeConfig = {
  promoBar: { text: string };
  hero: {
    badge: string;
    /** One line per row; the last row gets the spectrum gradient. */
    headline: string;
    sub: string;
    ctaLabel: string;
    ctaHref: string;
    cta2Label: string;
    cta2Href: string;
    /** Products whose photos stand on the hero display (up to 3). */
    skus: string[];
  };
  ticker: string[];
  sections: Section[];
};

export const SECTION_LABELS: Record<SectionType, string> = {
  categories: "Category cards",
  statement: "Big statement",
  products: "Product row",
  showcase: "3D showcase",
  stats: "Store stats",
  reviews: "Customer reviews",
  why: "Why shop with us",
  custom: "Custom printing",
  banner: "Promo banner",
};

export const DEFAULT_HOME: HomeConfig = {
  promoBar: { text: `Free US shipping on orders $${site.policy.freeShippingThreshold}+` },
  hero: {
    badge: "{count} products in stock · ships from Texas",
    headline: "Print it.\nWear it.\nGift it.",
    sub: `All kinds of products in one place — DTF and heat transfer papers, printing materials, jewelry, sunglasses, men's gear and more — from a family-run US store with ${site.external.ebayOrders} happy orders behind it.`,
    ctaLabel: "Shop all {count} products",
    ctaHref: "/shop",
    cta2Label: "Custom printing",
    cta2Href: "/custom-printing",
    skus: ["BJ001", "SG-LOCS", "DTF-GLIT-A3-GOLD", "PEN001", "DTF-ROLL-30-100"],
  },
  ticker: [
    `Free US shipping over $${site.policy.freeShippingThreshold}`,
    `${site.policy.returnWindowDays}-day returns`,
    "Secure checkout by Stripe",
    `${site.external.ebayOrders} orders shipped`,
    `${site.external.ebayFeedback} feedback`,
    "Family-run, ships from Texas",
  ],
  sections: [
    { id: "categories", type: "categories", visible: true, eyebrow: "Shop by department", title: "Something for everyone. All of it in stock." },
    {
      id: "statement",
      type: "statement",
      visible: true,
      text: `We only sell what we'd buy ourselves — real photos, honest prices, and parcels that leave Texas within ${site.policy.handlingDays}.`,
    },
    { id: "trending", type: "products", visible: true, eyebrow: "Trending now", title: "What everyone's adding to cart", source: "trending", skus: [] },
    {
      id: "showcase",
      type: "showcase",
      visible: true,
      eyebrow: "Turn it over",
      title: "See both sides before you buy.",
      body: "Grab a card and spin it. The front and the back are our own photos of the item that ships — no renders, no stock images.",
      skus: ["SG-AIRFORCE", "PEN001", "DTF-ROLL-30-100", "BJ002"],
    },
    { id: "stats", type: "stats", visible: true },
    { id: "reviews", type: "reviews", visible: true, eyebrow: "Customer reviews", title: "Straight from our eBay buyers." },
    {
      id: "why",
      type: "why",
      visible: true,
      items: [
        { t: "We check what we sell", b: "Every product is checked before it lists, and the printing supplies are the ones in our own press room. When something stops behaving, it comes off the site." },
        { t: "One order, one parcel", b: "Everything ships together from the same shelf in Texas — one tracking number, whatever mix of products you order." },
        { t: "Priced for resale where it counts", b: "Wholesale lots are costed for a market stall or a counter. Single pieces are for gifting. Both are marked plainly." },
      ],
    },
    {
      id: "custom",
      type: "custom",
      visible: true,
      eyebrow: "Custom printing",
      title: "Your artwork, pressed properly.",
      body: "Sublimation and DTF on our blanks or yours. You get a written price and a digital proof before anything touches a heat press.",
    },
  ],
};

/** Is this section showing right now? Hidden, not started or ended → no. */
export function isLive(s: Section, now = Date.now()): boolean {
  if (!s.visible) return false;
  if (s.start && Date.parse(s.start) > now) return false;
  if (s.end && Date.parse(s.end) <= now) return false;
  return true;
}

/**
 * Merge a stored config over the defaults, so a config saved before a field
 * existed still renders, and a corrupt one never takes the homepage down.
 */
export function normalize(raw: unknown): HomeConfig {
  const d = DEFAULT_HOME;
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<HomeConfig>;
  const sections = Array.isArray(r.sections)
    ? r.sections.filter((s): s is Section => !!s && typeof s === "object" && typeof (s as Section).type === "string" && (s as Section).type in SECTION_LABELS)
    : d.sections;
  return {
    promoBar: { ...d.promoBar, ...(r.promoBar ?? {}) },
    hero: { ...d.hero, ...(r.hero ?? {}) },
    ticker: Array.isArray(r.ticker) ? r.ticker.map(String).filter(Boolean) : d.ticker,
    sections,
  };
}

/** The current time, read outside render so components stay pure. */
export function nowMs(): number {
  return Date.now();
}
