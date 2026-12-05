import type { Metadata } from "next";
import Link from "next/link";
import { BatchShip } from "./BatchShip";

export const metadata: Metadata = { title: "Morning batch" };

export default function BatchPage() {
  return (
    <>
      <Link href="/admin/shipping" className="text-[13px] font-bold text-duv-violet underline underline-offset-4">← Shipping</Link>
      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-[-0.03em]">Morning batch</h1>
      <p className="mt-1 max-w-2xl text-[14px] text-duv-muted">
        Every paid order waiting to ship, with the cheapest label already chosen. Change any of them, then buy them all in one
        go and print one document with every label and packing slip. Nothing is bought until you press Buy.
      </p>
      <div className="mt-6"><BatchShip /></div>
    </>
  );
}
