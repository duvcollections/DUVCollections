import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Unsubscribed", robots: { index: false, follow: false } };

export default async function Unsubscribed({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <>
      <PageHeader
        eyebrow="Emails"
        title={error ? "That link" : "You're"}
        accent={error ? "didn't work." : "unsubscribed."}
        lede={
          error
            ? "It may be old or incomplete. Email us and we'll take you off the list straight away."
            : "You won't get any more marketing emails from us. Order and shipping emails for anything you buy will still arrive."
        }
        compact
      />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Link href={error ? "/support" : "/"} className="btn btn-ink">{error ? "Contact us" : "Back to the shop"}</Link>
      </div>
    </>
  );
}
