import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { WishlistView } from "./WishlistView";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false, follow: true } };

export default function WishlistPage() {
  return (
    <>
      <PageHeader eyebrow="Wishlist" title="Saved for" accent="later." lede="Your favourites, kept on this device. Add them to your cart whenever you're ready." compact />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <WishlistView />
      </div>
    </>
  );
}
