"use client";

import Link from "next/link";
import { ProductImage } from "@/components/ProductImage";
import { Mark } from "@/components/Mark";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";
import { trackEvent } from "@/components/Analytics";

import { site, money } from "@/lib/site";

export function CartView() {
  // Read here rather than as a server prop: taking it from `searchParams` on
  // the page would make the whole cart route render server-side on every visit.
  const cancelled = useSearchParams().get("cancelled") === "1";

  const {
    catalog, lines, ready, setQty, remove, subtotal, shipping,
    freeShippingGap, count, add,
  } = useCart();

  // ---- live shipping ------------------------------------------------------
  // The ZIP is remembered between visits; the quote is refreshed whenever the
  // basket changes. The server prices everything — this only displays it.
  type ShipOption = { id: string; label: string; amountCents: number; free: boolean; minDays: number; maxDays: number };
  const [zip, setZip] = useState("");
  const [zipDraft, setZipDraft] = useState("");
  const [quote, setQuote] = useState<{ options: ShipOption[]; source: string; note?: string } | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("duv-zip") ?? "";
      if (/^\d{5}$/.test(saved)) {
        const id = requestAnimationFrame(() => {
          setZip(saved);
          setZipDraft(saved);
        });
        return () => cancelAnimationFrame(id);
      }
    } catch {
      /* storage unavailable — the shopper just types it */
    }
  }, []);

  const basketKey = lines.map((l) => `${l.sku}x${l.qty}`).join(",");
  useEffect(() => {
    if (!/^\d{5}$/.test(zip) || lines.length === 0) return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      setQuoting(true);
      setQuoteError(null);
      try {
        const res = await fetch("/api/shipping/rates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ zip, lines: lines.map((l) => ({ sku: l.sku, qty: l.qty })) }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) setQuoteError(data.error ?? "Couldn't get shipping rates.");
        else setQuote(data);
      } catch {
        if (!cancelled) setQuoteError("Couldn't get shipping rates. Check your connection.");
      } finally {
        if (!cancelled) setQuoting(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zip, basketKey]);

  function applyZip(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{5}$/.test(zipDraft)) {
      setQuoteError("Enter a 5-digit US ZIP code.");
      return;
    }
    setZip(zipDraft);
    try {
      localStorage.setItem("duv-zip", zipDraft);
    } catch {}
  }

  const cheapest = quote?.options[0];
  const liveShipping = cheapest ? cheapest.amountCents / 100 : null;
  const shownShipping = liveShipping ?? shipping;
  const shownTotal = subtotal + shownShipping;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkout() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zip, lines: lines.map((l) => ({ sku: l.sku, qty: l.qty })) }),
      });

      // Parse defensively. If the endpoint is missing or misconfigured the body
      // is an HTML error page, not JSON — and reporting that as "check your
      // connection" sends everyone hunting for the wrong problem.
      let data: { url?: string; error?: string } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        setError(
          `Checkout is misconfigured (server said ${res.status}). Please email us and we'll take your order directly.`,
        );
        setBusy(false);
        return;
      }

      if (!res.ok || !data.url) {
        setError(data.error ?? `Something went wrong (${res.status}). Please try again.`);
        setBusy(false);
        return;
      }

      // Fire before the redirect: once we hand off to Stripe this page is gone,
      // and an event queued after navigation never sends.
      trackEvent("Checkout started", { items: count, value: shownTotal.toFixed(2) });

      // Hand off to Stripe's hosted page. Card details never touch our servers.
      window.location.href = data.url;
    } catch {
      setError("We couldn't reach the payment service. Check your connection and try again.");
      setBusy(false);
    }
  }

  if (!ready) {
    return <p className="py-16 text-center text-duv-muted">Loading your cart…</p>;
  }

  if (count === 0) {
    return (
      <div className="relative overflow-hidden rounded-[32px] bg-white p-14 text-center ring-1 ring-ink/8">
        <Mark className="mx-auto mb-5 h-16 w-16" />
        <p className="font-display text-3xl font-extrabold tracking-[-0.03em] text-ink">Your cart is empty</p>
        <p className="mx-auto mt-2 max-w-[42ch] text-[15px] text-duv-muted">
          Nothing added yet. Have a look at the printing supplies or the jewelry shelves.
        </p>
        <Link
          href="/shop"
          className="btn btn-flame mt-7"
        >
          Browse the catalogue
        </Link>
      </div>
    );
  }

  // "Goes well with": same categories as the basket, not already in it, in
  // stock. Under the free-shipping line, the cheapest items that close the gap
  // come first — a suggestion that saves the shopper money, not just one that
  // adds to the bill.
  const inCart = new Set(lines.map((l) => l.sku));
  const cats = new Set(lines.map((l) => catalog.find((p) => p.sku === l.sku)?.category).filter(Boolean));
  const pool = catalog.filter((p) => !inCart.has(p.sku) && p.inStock !== false && p.image);
  const sameCat = pool.filter((p) => cats.has(p.category));
  const base = sameCat.length >= 3 ? sameCat : pool;
  const suggestions = (
    freeShippingGap > 0
      ? [...base].sort((a, b) => {
          const ca = a.price >= freeShippingGap ? 0 : 1;
          const cb = b.price >= freeShippingGap ? 0 : 1;
          return ca - cb || Math.abs(a.price - freeShippingGap) - Math.abs(b.price - freeShippingGap);
        })
      : base
  ).slice(0, 4);

  return (
    <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr] lg:items-start">
      <div className="space-y-8">
      <ul className="divide-y divide-duv-line overflow-hidden rounded-[28px] bg-white ring-1 ring-ink/8">
        {lines.map((l) => {
          const p = catalog.find((x) => x.sku === l.sku);
          if (!p) return null;
          return (
            <li key={l.sku} className="flex gap-4 p-4 sm:gap-5 sm:p-5">
              <Link href={`/product/${p.slug}`} className="shrink-0">
                <ProductImage
                  sku={p.sku}
                  category={p.category}
                  art={p.art}
                  title={p.title}
                  productImages={p.image ? [p.image] : undefined}
                  compact
                  className="h-24 w-24 rounded-2xl ring-1 ring-ink/8 sm:h-28 sm:w-28"
                />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <h2 className="text-[15px] font-semibold leading-snug text-ink">
                  <Link href={`/product/${p.slug}`} className="hover:text-iris">
                    {p.title}
                  </Link>
                </h2>
                <p className="mt-1 text-[12.5px] text-duv-faint-ink">SKU {p.sku}</p>
                <div className="mt-auto flex flex-wrap items-center gap-4 pt-3">
                  <div className="flex items-center gap-1 rounded-full bg-mist">
                    <button
                      type="button"
                      onClick={() => setQty(l.sku, l.qty - 1)}
                      aria-label={`Decrease quantity of ${p.title}`}
                      className="h-9 w-9 rounded-full text-[17px] font-bold text-duv-muted hover:text-duv-plum"
                    >
                      −
                    </button>
                    <span className="min-w-7 text-center text-[14px] font-bold tabular-nums">
                      {l.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty(l.sku, l.qty + 1)}
                      aria-label={`Increase quantity of ${p.title}`}
                      className="h-9 w-9 rounded-full text-[17px] font-bold text-duv-muted hover:text-duv-plum"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(l.sku)}
                    className="text-[13px] font-semibold text-duv-muted underline underline-offset-2 hover:text-duv-red"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <p className="shrink-0 font-display text-[19px] font-extrabold tabular-nums text-ink">
                {money(p.price * l.qty)}
              </p>
            </li>
          );
        })}
      </ul>

      {suggestions.length > 0 && (
        <section aria-labelledby="goes-well">
          <h2 id="goes-well" className="font-display text-[22px] font-extrabold tracking-[-0.03em]">
            {freeShippingGap > 0 ? `Goes well with — and gets you free shipping` : "Goes well with"}
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {suggestions.map((p) => (
              <li key={p.sku} className="flex flex-col rounded-[20px] bg-white p-3 ring-1 ring-ink/8">
                <Link href={`/product/${p.slug}`} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.image!.startsWith("/products/") ? p.image!.replace(/\.webp$/, "-sm.webp") : p.image}
                    alt=""
                    className="aspect-square w-full rounded-xl bg-mist object-contain"
                    loading="lazy"
                  />
                  <span className="mt-2 line-clamp-2 text-[12.5px] font-semibold leading-snug">{p.title}</span>
                </Link>
                <span className="mt-1 font-display text-[15px] font-extrabold">{money(p.price)}</span>
                <button
                  type="button"
                  onClick={() => add(p.sku, 1)}
                  className="mt-2 rounded-full bg-ink px-3 py-2 text-[12.5px] font-bold text-white hover:bg-iris"
                >
                  Add
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>

      <aside className="relative overflow-hidden rounded-[28px] bg-ink p-6 text-white sm:p-7 lg:sticky lg:top-24">
        <div className="aura -right-16 -top-16 h-48 w-48 bg-iris/40" aria-hidden="true" />
        <h2 className="relative font-display text-2xl font-extrabold tracking-[-0.03em]">Order summary</h2>

        {freeShippingGap > 0 ? (
          <div className="relative mt-4 rounded-2xl bg-white/8 px-4 py-3.5">
            <p className="text-[13px] font-semibold text-white">
              Add <span className="text-lime">{money(freeShippingGap)}</span> more for free shipping.
            </p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              <div
                className="h-full rounded-full bg-gradient-to-r from-lime to-sky transition-[width] duration-500"
                style={{ width: `${Math.min(100, (subtotal / site.policy.freeShippingThreshold) * 100)}%` }}
              />
            </div>
          </div>
        ) : (
          <p className="relative mt-4 rounded-2xl bg-lime/15 px-4 py-3 text-[13px] font-semibold text-lime">
            Your order ships free.
          </p>
        )}

        {/* Live rates by ZIP */}
        <form onSubmit={applyZip} className="relative mt-5">
          <label htmlFor="ship-zip" className="text-[12px] font-bold uppercase tracking-[0.14em] text-on-ink">
            Ship to ZIP code
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="ship-zip"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              value={zipDraft}
              onChange={(e) => setZipDraft(e.target.value.replace(/\D/g, ""))}
              placeholder="e.g. 75407"
              className="min-w-0 flex-1 rounded-full border-0 bg-white/10 px-4 py-2.5 text-[15px] text-white ring-1 ring-white/15 placeholder:text-white/40 focus:ring-2 focus:ring-lime focus:outline-none"
            />
            <button type="submit" className="rounded-full bg-white px-4 py-2.5 text-[13.5px] font-bold text-ink hover:bg-lime">
              {quoting ? "…" : zip ? "Update" : "Get rates"}
            </button>
          </div>
          {quoteError && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#ff8fa3]">{quoteError}</p>}
        </form>

        {quote && (
          <ul className="relative mt-3 space-y-1.5" aria-label="Shipping options">
            {quote.options.map((o, i) => (
              <li
                key={o.id + i}
                className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[13px] ${
                  i === 0 ? "bg-white/10 ring-1 ring-lime/40" : "bg-white/5"
                }`}
              >
                <span>
                  <span className="block font-semibold text-white">{o.label}</span>
                  <span className="text-[12px] text-on-ink">
                    Arrives in {o.minDays}–{o.maxDays} business days
                  </span>
                </span>
                <span className="shrink-0 font-bold tabular-nums">
                  {o.amountCents === 0 ? <span className="text-lime">Free</span> : money(o.amountCents / 100)}
                </span>
              </li>
            ))}
            <li className="px-1 pt-1 text-[11.5px] text-on-ink">
              {quote.source === "live"
                ? "Live carrier rates for your ZIP. You choose the service on the payment page."
                : quote.note}
            </li>
          </ul>
        )}

        <dl className="relative mt-5 space-y-2.5 text-[14.5px]">
          <div className="flex justify-between">
            <dt className="text-on-ink">Subtotal</dt>
            <dd className="font-semibold tabular-nums">{money(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-on-ink">
              Shipping
              {!quote && <span className="block text-[12px] text-on-ink">Estimate — enter your ZIP for live rates</span>}
            </dt>
            <dd className="font-semibold tabular-nums">
              {shownShipping === 0 ? <span className="text-lime">Free</span> : money(shownShipping)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-on-ink">Sales tax</dt>
            <dd className="text-[13px] text-on-ink">Calculated at checkout</dd>
          </div>
          <div className="flex justify-between border-t border-white/10 pt-3.5 text-[17px]">
            <dt className="font-bold">Total</dt>
            <dd className="font-display text-[22px] font-extrabold tabular-nums">{money(shownTotal)}</dd>
          </div>
        </dl>

        {cancelled && !error && (
          <p className="relative mt-5 rounded-2xl bg-gold/15 px-4 py-3 text-[13px] text-gold">
            Checkout was cancelled — nothing was charged and your cart is still here.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="relative mt-5 rounded-2xl bg-flame/15 px-4 py-3 text-[13px] font-semibold text-[#ff8fa3]"
          >
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={checkout}
          disabled={busy}
          className="relative mt-6 w-full rounded-full bg-lime px-6 py-4 text-[16px] font-bold text-ink transition hover:-translate-y-0.5 hover:bg-white disabled:cursor-wait disabled:bg-white/40"
        >
          {busy ? "Taking you to checkout…" : "Checkout securely"}
        </button>

        <p className="relative mt-3 text-center text-[12.5px] leading-relaxed text-on-ink">
          Payment is handled by Stripe. Your card details go straight to them and never
          touch our servers. Sales tax is calculated from your delivery address on the
          next screen.
        </p>
        <p className="relative mt-2 text-center text-[12.5px] text-on-ink">
          Prefer an invoice?{" "}
          <a
            className="font-semibold text-lime underline underline-offset-2"
            href={`mailto:${site.contact.sales}`}
          >
            Email {site.contact.sales}
          </a>
        </p>
      </aside>
    </div>
  );
}
