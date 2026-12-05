import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { verifyOrderToken, nowMs } from "@/lib/order-token";
import { getOrder } from "@/lib/orders-admin";
import { openReturnFor } from "@/lib/returns";
import { site } from "@/lib/site";
import { ReturnForm } from "./ReturnForm";

export const metadata: Metadata = { title: "Start a return", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function StartReturn({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const sessionId = t ? await verifyOrderToken(t, nowMs()) : null;
  const order = sessionId ? await getOrder(sessionId).catch(() => null) : null;
  const open = order ? await openReturnFor(order.id) : null;

  const blocked = !t || !order
    ? "This link has expired. Open your order from your latest order email, or track it by number."
    : order.status !== "shipped"
      ? "Returns can be started once your order has shipped."
      : open
        ? `Return R-${open.id} is already open for this order (${open.status}). We'll email you about it.`
        : null;

  return (
    <>
      <PageHeader eyebrow={order ? `Order ${order.ref}` : "Returns"} title="Start a" accent="return." lede={`You have ${site.policy.returnWindowDays} days from delivery. Tell us what's coming back and why — we'll email a prepaid label.`} compact />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        {blocked ? (
          <div className="rounded-[24px] bg-white p-6 ring-1 ring-ink/8">
            <p className="text-[15px]">{blocked}</p>
            <div className="mt-4 flex gap-3">
              <Link href="/orders" className="btn btn-ink">Track an order</Link>
              <Link href="/policies/returns" className="btn border border-ink/15 bg-white">Returns policy</Link>
            </div>
          </div>
        ) : (
          <ReturnForm t={t!} items={order!.items.map((i) => ({ title: i.title, qty: i.qty }))} />
        )}
      </div>
    </>
  );
}
