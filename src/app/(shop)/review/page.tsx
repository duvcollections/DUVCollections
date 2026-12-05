import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { verifyOrderToken, nowMs } from "@/lib/order-token";
import { getOrder } from "@/lib/orders-admin";
import { getProducts } from "@/lib/catalog";
import { reviewedSkus } from "@/lib/reviews";
import { ReviewForm } from "./ReviewForm";

export const metadata: Metadata = { title: "Review your order", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Opened from the signed link in order emails and the tracking page. */
export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const sessionId = t ? await verifyOrderToken(t, nowMs()) : null;
  const order = sessionId ? await getOrder(sessionId).catch(() => null) : null;

  if (!t || !order || order.status === "unpaid") {
    return (
      <>
        <PageHeader eyebrow="Reviews" title="This link has" accent="expired." lede="Open the review link in your most recent order email, or track your order to get a fresh one." compact />
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
          <Link href="/orders" className="btn btn-ink">Track an order</Link>
        </div>
      </>
    );
  }

  const [products, done] = await Promise.all([getProducts(), reviewedSkus(order.id)]);
  const items = order.skus
    .map((l) => products.find((p) => p.sku === l.sku))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const open = items.filter((p) => !done.has(p.sku));

  return (
    <>
      <PageHeader eyebrow={`Order ${order.ref}`} title="How did we" accent="do?" lede="Reviews from real buyers help other shoppers — and tell us what to stock more of." compact />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
        {open.length === 0 ? (
          <p className="rounded-[24px] bg-white p-8 text-center text-duv-muted ring-1 ring-ink/8">
            You&rsquo;ve reviewed everything in this order. Thank you!
          </p>
        ) : (
          open.map((p) => <ReviewForm key={p.sku} t={t} sku={p.sku} title={p.title} defaultName={order.name ?? ""} />)
        )}
      </div>
    </>
  );
}
