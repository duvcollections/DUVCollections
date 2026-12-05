import { stripeClient, secret } from "@/lib/stripe";

/**
 * Where we're selling, and how close each state is to an economic-nexus
 * threshold. A guide only: thresholds change, some states count marketplace
 * (eBay) sales or use the calendar year — always confirm with an accountant
 * or Stripe Tax's own threshold monitoring before registering.
 */

/** Dollar thresholds that differ from the common $100,000 (2026). `and` = both tests must be met. */
const SPECIAL: Record<string, { dollars: number; orders?: number; and?: boolean }> = {
  AL: { dollars: 250_000 },
  CA: { dollars: 500_000 },
  MS: { dollars: 250_000 },
  NY: { dollars: 500_000, orders: 100, and: true },
  TX: { dollars: 500_000 },
  CT: { dollars: 100_000, orders: 200, and: true },
};
const NO_SALES_TAX = new Set(["DE", "MT", "NH", "OR", "AK"]); // AK: local only, handled by ARSSTC

export type StateRow = {
  state: string;
  sales: number;
  orders: number;
  threshold: number;
  pctOfThreshold: number;
  registered: boolean;
  noSalesTax: boolean;
  status: "registered" | "over" | "watch" | "fine";
};

export async function nexusReport(): Promise<{ rows: StateRow[]; registrations: string[]; since: string }> {
  const stripe = stripeClient(await secret("STRIPE_SECRET_KEY"));
  const since = Math.floor(Date.now() / 1000) - 365 * 86400;
  const by = new Map<string, { sales: number; orders: number }>();
  let n = 0;
  for await (const s of stripe.checkout.sessions.list({ limit: 100, created: { gte: since } })) {
    if (s.payment_status !== "paid") continue;
    const st = s.collected_information?.shipping_details?.address?.state ?? s.customer_details?.address?.state;
    if (!st) continue;
    const cur = by.get(st) ?? { sales: 0, orders: 0 };
    // Gross sales excluding the tax itself.
    cur.sales += ((s.amount_total ?? 0) - (s.total_details?.amount_tax ?? 0)) / 100;
    cur.orders += 1;
    by.set(st, cur);
    if (++n >= 5000) break;
  }
  const regs = (await stripe.tax.registrations.list({ status: "active", limit: 100 })).data
    .map((r) => r.country_options?.us?.state)
    .filter((x): x is string => Boolean(x));

  const rows: StateRow[] = [...by.entries()].map(([state, v]) => {
    const rule = SPECIAL[state] ?? { dollars: 100_000 };
    const pct = (v.sales / rule.dollars) * 100;
    const registered = regs.includes(state);
    const noSalesTax = NO_SALES_TAX.has(state);
    const over = rule.and ? v.sales >= rule.dollars && v.orders >= (rule.orders ?? 0) : v.sales >= rule.dollars;
    return {
      state,
      sales: Math.round(v.sales * 100) / 100,
      orders: v.orders,
      threshold: rule.dollars,
      pctOfThreshold: Math.round(pct * 10) / 10,
      registered,
      noSalesTax,
      status: registered ? "registered" : noSalesTax ? "fine" : over ? "over" : pct >= 75 ? "watch" : "fine",
    };
  });
  rows.sort((a, b) => b.pctOfThreshold - a.pctOfThreshold);
  return { rows, registrations: regs, since: new Date(since * 1000).toISOString().slice(0, 10) };
}
