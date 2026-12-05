import type Stripe from "stripe";
import { stripeClient, secret } from "@/lib/stripe";
import { toOrder, type Order } from "@/lib/orders-admin";
import { allProducts } from "@/lib/catalog";

/**
 * Money in and out per order, for one calendar month (Texas time).
 *
 * Revenue, tax and shipping come from the Checkout Session; the Stripe fee
 * from the charge's balance transaction; label cost from what we paid Shippo;
 * product cost from each product's cost price where it has one. Sales tax is
 * money collected for the state, so it is never counted as income.
 */
export type OrderLine = {
  date: string;
  ref: string;
  sessionId: string;
  customer: string;
  status: Order["status"];
  items: number;
  productSales: number;
  shippingCharged: number;
  discount: number;
  tax: number;
  total: number;
  refunded: number;
  stripeFee: number;
  labelCost: number;
  productCost: number;
  /** null when some item has no cost price set — profit would be overstated. */
  profit: number | null;
  costComplete: boolean;
  paymentMethod: string;
};

export async function monthLines(year: number, month: number): Promise<OrderLine[]> {
  const stripe = stripeClient(await secret("STRIPE_SECRET_KEY"));
  // Month boundaries in America/Chicago (UTC−6 / −5): build them from local midnight.
  const start = Date.parse(`${year}-${String(month).padStart(2, "0")}-01T06:00:00Z`) / 1000;
  const endMonth = month === 12 ? 1 : month + 1;
  const endYear = month === 12 ? year + 1 : year;
  const end = Date.parse(`${endYear}-${String(endMonth).padStart(2, "0")}-01T06:00:00Z`) / 1000;

  const sessions: Stripe.Checkout.Session[] = [];
  for await (const s of stripe.checkout.sessions.list({
    limit: 100,
    created: { gte: start, lt: end },
    expand: ["data.line_items", "data.payment_intent.latest_charge.balance_transaction"],
  })) {
    if (s.payment_status === "paid") sessions.push(s);
    if (sessions.length >= 1000) break;
  }

  const products = await allProducts();
  const cost = new Map(products.map((p) => [p.sku, p.costPrice ?? null]));

  return sessions
    .map((s) => {
      const o = toOrder(s);
      const pi = typeof s.payment_intent === "object" ? s.payment_intent : null;
      const charge = pi && typeof pi.latest_charge === "object" ? pi.latest_charge : null;
      const bt = charge && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
      const stripeFee = bt ? bt.fee / 100 : 0;
      let productCost = 0;
      let costComplete = true;
      for (const l of o.skus) {
        const c = cost.get(l.sku);
        if (c === null || c === undefined) costComplete = false;
        else productCost += c * l.qty;
      }
      const labelCost = o.labelCost ?? 0;
      const productSales = o.items.reduce((sum, i) => sum + i.amount, 0);
      const net = o.total - o.tax - o.refundedAmount - stripeFee - labelCost - productCost;
      return {
        date: new Date(o.created * 1000).toLocaleDateString("en-CA", { timeZone: "America/Chicago" }),
        ref: o.ref,
        sessionId: o.id,
        customer: o.name ?? o.email ?? "",
        status: o.status,
        items: o.skus.reduce((n, l) => n + l.qty, 0),
        productSales,
        shippingCharged: o.shipping,
        discount: o.discount,
        tax: o.tax,
        total: o.total,
        refunded: o.refundedAmount,
        stripeFee,
        labelCost,
        productCost,
        profit: costComplete ? Math.round(net * 100) / 100 : null,
        costComplete,
        paymentMethod: o.paymentMethod ?? "",
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

const r2 = (n: number) => n.toFixed(2);
const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One row per order. Column names chosen to map cleanly in QuickBooks' bank/sales import. */
export function toCsv(lines: OrderLine[]): string {
  const head = [
    "Date", "Order", "Customer", "Status", "Payment method", "Items",
    "Product sales", "Shipping charged", "Discount", "Sales tax collected", "Total charged",
    "Refunded", "Stripe fee", "Shipping label cost", "Product cost", "Net profit",
  ];
  const rows = lines.map((l) => [
    l.date, l.ref, l.customer, l.status, l.paymentMethod, l.items,
    r2(l.productSales), r2(l.shippingCharged), r2(l.discount), r2(l.tax), r2(l.total),
    r2(l.refunded), r2(l.stripeFee), r2(l.labelCost), l.costComplete ? r2(l.productCost) : "",
    l.profit === null ? "" : r2(l.profit),
  ]);
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
