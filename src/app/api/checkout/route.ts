import { NextRequest, NextResponse } from "next/server";
import { stripeClient, secret } from "@/lib/stripe";
import { priceCart } from "@/lib/orders";
import { site } from "@/lib/site";
import { isZip, shippingOptions, type ShipOption } from "@/lib/live-shipping";
import { currentCustomer, listAddresses } from "@/lib/account";


/**
 * Creates a Stripe Checkout Session and returns its URL.
 *
 * Nothing sensitive crosses the wire to the browser: the response is a redirect
 * URL to Stripe's own hosted page, so card details never touch this server and
 * the site stays in the simplest PCI scope there is.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const cart = (body as { lines?: unknown })?.lines;
  const priced = await priceCart(cart);
  if ("error" in priced) {
    return NextResponse.json({ error: priced.error }, { status: 400 });
  }

  // Shipping options are re-quoted here, never taken from the browser. With a
  // ZIP the shopper gets live carrier rates; without one, the weight-band
  // estimate keeps checkout working.
  const zip = (body as { zip?: unknown })?.zip;
  const options: ShipOption[] = isZip(zip)
    ? (await shippingOptions(priced.weightOz, priced.subtotal, zip)).options
    : [
        {
          id: "standard",
          label: priced.shippingLabel,
          amountCents: priced.shipping,
          free: priced.freeShipping,
          minDays: 4,
          maxDays: 9,
        },
      ];

  let stripe;
  try {
    stripe = stripeClient(await secret("STRIPE_SECRET_KEY"));
  } catch (err) {
    console.error("Stripe not configured:", (err as Error).message);
    return NextResponse.json(
      { error: "Payments aren't switched on yet. Please email us and we'll invoice you." },
      { status: 503 },
    );
  }

  const origin = req.headers.get("origin") ?? site.url;

  // Signed-in shoppers get their email and default address filled in. Stripe
  // prefills from a Customer, so we keep one per account email, holding the
  // default shipping address. Guests check out exactly as before.
  let customer: string | undefined;
  try {
    const email = await currentCustomer();
    if (email) {
      const def = (await listAddresses(email)).find((a) => a.isDefault);
      const shipping = def
        ? {
            name: def.name,
            phone: def.phone || undefined,
            address: { line1: def.line1, line2: def.line2 || undefined, city: def.city, state: def.state, postal_code: def.zip, country: "US" },
          }
        : undefined;
      const found = (await stripe.customers.list({ email, limit: 1 })).data[0];
      customer = found
        ? (await stripe.customers.update(found.id, shipping ? { shipping } : {})).id
        : (await stripe.customers.create({ email, ...(shipping ? { shipping, name: def!.name } : {}) })).id;
    }
  } catch (err) {
    console.error("[checkout] could not attach account:", err);
    customer = undefined;
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      // Guest checkout: an email is all we ask for. Signed-in: their account.
      ...(customer
        ? { customer, customer_update: { shipping: "auto" as const, address: "auto" as const, name: "auto" as const } }
        : { customer_creation: "if_required" as const }),
      // Unpaid checkouts close after 3 hours. The first "you left something"
      // reminder goes then; the second at 24 hours (see the cron route).
      expires_at: Math.floor(Date.now() / 1000) + 3 * 3600,
      line_items: priced.lines.map((l) => ({
        quantity: l.qty,
        price_data: {
          currency: "usd",
          unit_amount: l.unitAmount,
          product_data: { name: l.title, metadata: { sku: l.sku } },
        },
      })),

      // Sales tax by delivery address. Rates differ by state, county and city,
      // which is why it can't be shown before an address is entered.
      automatic_tax: { enabled: true },

      shipping_address_collection: { allowed_countries: ["US"] },
      // Stripe lists these on its own page and the shopper picks one there.
      shipping_options: options.slice(0, 5).map((o) => ({
        shipping_rate_data: {
          type: "fixed_amount" as const,
          display_name: o.label,
          fixed_amount: { amount: o.amountCents, currency: "usd" },
          // Shipping is taxable in Texas and most US states. Set explicitly
          // rather than relying on the dashboard's preset.
          tax_behavior: "exclusive" as const,
          tax_code: "txcd_92010001", // Shipping
          delivery_estimate: {
            minimum: { unit: "business_day" as const, value: o.minDays },
            maximum: { unit: "business_day" as const, value: o.maxDays },
          },
          metadata: { service: o.id },
        },
      })),

      // Stripe's page in the DUV look. Set per session so it can't drift from
      // the site, and needs no dashboard access to change.
      branding_settings: {
        display_name: site.name,
        background_color: "#f7f5f1",
        button_color: "#0f0d1f",
        border_style: "pill",
        font_family: "inter",
        logo: { type: "url", url: `${site.url}/brand/logo/duv-logo.png` },
        icon: { type: "url", url: `${site.url}/brand/icon/duv-mark-512.png` },
      },

      phone_number_collection: { enabled: true },
      billing_address_collection: "auto",
      allow_promotion_codes: true,

      success_url: `${origin}/order/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/cart?cancelled=1`,

      metadata: {
        skus: priced.lines.map((l) => `${l.sku}x${l.qty}`).join(","),
        // Charged shipping and parcel weight, so profit-per-order and the
        // rate-health check can compare against the real label cost later.
        ship_charged: String(options[0]?.amountCents ?? priced.shipping),
        ship_zip: isZip(zip) ? zip : "",
        ship_weight_oz: String(Math.round(priced.weightOz)),
      },
    });

    if (!session.url) throw new Error("Stripe returned no checkout URL");
    return NextResponse.json({ url: session.url });
  } catch (err) {
    // Never echo the raw Stripe error to the browser — it can leak account detail.
    console.error("Checkout session failed:", err);
    return NextResponse.json(
      { error: "We couldn't start checkout. Please try again, or email us." },
      { status: 502 },
    );
  }
}
