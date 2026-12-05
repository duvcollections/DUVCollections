import { site } from "@/lib/site";
import { bandFor } from "@/lib/shipping-rates";
import { shippoKey, suggestParcel } from "@/lib/shippo";

/**
 * Live shipping options for a basket, priced by Shippo for the shopper's ZIP.
 *
 * Rules:
 *   - Orders of $75 or more get the cheapest service free. Faster services are
 *     still offered at their real price, as an upgrade.
 *   - Below $75 the shopper pays the carrier's rate, exactly as quoted.
 *   - If Shippo is unreachable or not configured, fall back to the weight
 *     bands in shipping-rates.ts. Checkout must never be blocked by a rate
 *     lookup — a slightly less precise price beats a lost sale.
 *
 * Every price is computed on the server. The browser only sends SKUs,
 * quantities and a ZIP code.
 */

export type ShipOption = {
  /** Stable key for the UI; not trusted by the server. */
  id: string;
  label: string;
  amountCents: number;
  free: boolean;
  /** Business days, including our own handling time. */
  minDays: number;
  maxDays: number;
};

export type ShipQuote = {
  options: ShipOption[];
  source: "live" | "estimate";
  /** Shown to the shopper when the quote is an estimate rather than live. */
  note?: string;
};

export const isZip = (z: unknown): z is string => typeof z === "string" && /^\d{5}$/.test(z);

/** Our handling time, added on top of the carrier's transit estimate. */
const HANDLING_MIN = 1;
const HANDLING_MAX = 2;

/** Short in-memory cache so repeated cart refreshes don't re-quote. */
const cache = new Map<string, { at: number; quote: ShipQuote }>();
const TTL_MS = 10 * 60 * 1000;

type RawRate = {
  provider?: string;
  servicelevel?: { name?: string; token?: string };
  amount?: string;
  estimated_days?: number;
  duration_terms?: string;
};

/** Friendlier names for the services shoppers actually see. */
function serviceName(r: RawRate): string {
  const token = r.servicelevel?.token ?? "";
  const known: Record<string, string> = {
    usps_ground_advantage: "USPS Ground Advantage",
    usps_priority: "USPS Priority Mail",
    usps_priority_express: "USPS Priority Mail Express",
    ups_ground: "UPS Ground",
    ups_ground_saver: "UPS Ground Saver",
    fedex_ground: "FedEx Ground",
    fedex_home_delivery: "FedEx Home Delivery",
  };
  return known[token] ?? `${r.provider ?? ""} ${r.servicelevel?.name ?? ""}`.trim();
}

async function liveRates(weightOz: number, zip: string): Promise<RawRate[]> {
  const key = await shippoKey();
  if (!key) throw new Error("not configured");
  const box = suggestParcel(weightOz).parcel;
  const a = site.privateContact.address;

  const res = await fetch("https://api.goshippo.com/shipments/", {
    method: "POST",
    headers: { Authorization: `ShippoToken ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      address_from: {
        name: site.legalName,
        street1: a.line1,
        city: a.city,
        state: a.state,
        zip: a.postalCode,
        country: a.countryCode,
      },
      // A quote address: ZIP and country are enough to rate a parcel.
      address_to: { zip, country: "US" },
      parcels: [
        {
          length: String(box.lengthIn),
          width: String(box.widthIn),
          height: String(box.heightIn),
          distance_unit: "in",
          weight: String(Math.max(1, Math.ceil(weightOz))),
          mass_unit: "oz",
        },
      ],
      async: false,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Shippo ${res.status}`);
  const body = (await res.json()) as { rates?: RawRate[] };
  return (body.rates ?? []).filter((r) => r.amount && Number.isFinite(Number(r.amount)));
}

/** Up to three sensible choices: cheapest, a faster upgrade, and the fastest. */
function pick(rates: RawRate[]): RawRate[] {
  const byPrice = [...rates].sort((x, y) => Number(x.amount) - Number(y.amount));
  const days = (r: RawRate) => (typeof r.estimated_days === "number" ? r.estimated_days : 9);
  const cheapest = byPrice[0];
  const chosen: RawRate[] = [cheapest];

  // Fastest affordable upgrade: quicker than the cheapest, cheapest of those.
  const quicker = byPrice.filter((r) => days(r) < days(cheapest));
  if (quicker[0]) chosen.push(quicker[0]);

  // Overnight-ish option, if there is one and it isn't absurdly priced.
  const fastest = [...rates].sort((x, y) => days(x) - days(y) || Number(x.amount) - Number(y.amount))[0];
  if (fastest && !chosen.includes(fastest) && days(fastest) <= 2 && Number(fastest.amount) < 120) {
    chosen.push(fastest);
  }
  return chosen;
}

function estimateQuote(weightOz: number, subtotalCents: number, note: string): ShipQuote {
  const free = subtotalCents >= site.policy.freeShippingThreshold * 100;
  const band = bandFor(weightOz);
  return {
    source: "estimate",
    note,
    options: [
      {
        id: "standard",
        label: free ? "Free standard shipping" : "Standard shipping",
        amountCents: free ? 0 : Math.round(band.price * 100),
        free,
        minDays: 3 + HANDLING_MIN,
        maxDays: 7 + HANDLING_MAX,
      },
    ],
  };
}

export async function shippingOptions(weightOz: number, subtotalCents: number, zip: string): Promise<ShipQuote> {
  const free = subtotalCents >= site.policy.freeShippingThreshold * 100;
  const cacheKey = `${zip}:${Math.ceil(weightOz)}:${free ? 1 : 0}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.quote;

  let rates: RawRate[];
  try {
    rates = await liveRates(weightOz, zip);
  } catch {
    return estimateQuote(weightOz, subtotalCents, "Live carrier rates are unavailable right now, so this is our standard estimate.");
  }
  if (rates.length === 0) {
    return estimateQuote(weightOz, subtotalCents, "No carrier quoted that ZIP, so this is our standard estimate.");
  }

  const options = pick(rates).map<ShipOption>((r, i) => {
    const days = typeof r.estimated_days === "number" ? r.estimated_days : null;
    const isFree = free && i === 0;
    return {
      id: r.servicelevel?.token ?? `rate-${i}`,
      label: isFree ? `Free shipping — ${serviceName(r)}` : serviceName(r),
      amountCents: isFree ? 0 : Math.round(Number(r.amount) * 100),
      free: isFree,
      minDays: (days ?? 3) + HANDLING_MIN,
      maxDays: (days ?? 7) + HANDLING_MAX,
    };
  });

  const quote: ShipQuote = { source: "live", options };
  cache.set(cacheKey, { at: Date.now(), quote });
  return quote;
}
