import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CartView } from "./CartView";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

/**
 * Rendered per request, like every shop route — see the note on `dynamic` in
 * `(shop)/layout.tsx` for why nothing under the shop is prerendered any more.
 */
export default function CartPage() {
  return (
    <>
      <PageHeader
        eyebrow="Checkout"
        title="Your cart"
        compact
        lede="Shipping and any sales tax are shown before you pay. We never add a fee at the last step."
      />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <Breadcrumbs trail={[{ href: "/", label: "Home" }, { label: "Cart" }]} />
        {/* useSearchParams needs a boundary to prerender around — without it
            the whole route falls back to server rendering, which is the thing
            we were trying to avoid. */}
        <Suspense fallback={<p className="text-[15px] text-duv-muted">Loading your cart…</p>}>
          <CartView />
        </Suspense>
      </div>
    </>
  );
}
