"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useState } from "react";

/**
 * Cloudflare Web Analytics, loaded only after the visitor agrees.
 *
 * It sets no cookies and collects no personal data, but we still ask: the
 * choice is remembered in this browser ("duv-consent": "yes" | "no") and can
 * be changed from the privacy policy page. Declining loads nothing at all.
 */
const TOKEN = "43fb24a14cdc480da59bfacfef03e961";
const KEY = "duv-consent";

export function Analytics() {
  const [choice, setChoice] = useState<"yes" | "no" | null | "unknown">("unknown");

  useEffect(() => {
    let v: string | null = null;
    try {
      v = localStorage.getItem(KEY);
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a browser-only value
    setChoice(v === "yes" || v === "no" ? v : null);
    const reopen = () => setChoice(null);
    window.addEventListener("duv-consent-reopen", reopen);
    return () => window.removeEventListener("duv-consent-reopen", reopen);
  }, []);

  const decide = (v: "yes" | "no") => {
    try {
      localStorage.setItem(KEY, v);
    } catch {}
    setChoice(v);
  };

  return (
    <>
      {choice === "yes" && (
        <Script
          defer
          strategy="afterInteractive"
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: TOKEN })}
        />
      )}
      {choice === null && (
        <div
          role="dialog"
          aria-label="Analytics choice"
          className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl rounded-[22px] bg-ink p-4 text-white shadow-2xl ring-1 ring-white/10 sm:bottom-5 sm:p-5"
        >
          <p className="text-[14px] leading-relaxed text-on-ink">
            <span className="font-bold text-white">Can we count your visit?</span> We use privacy-friendly
            analytics — no ads, no tracking cookies, nothing sold — to see which pages help.{" "}
            <Link href="/policies/privacy" className="font-semibold text-lime underline underline-offset-4">Privacy policy</Link>
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => decide("yes")} className="rounded-full bg-lime px-5 py-2 text-[14px] font-bold text-ink">
              That&rsquo;s fine
            </button>
            <button type="button" onClick={() => decide("no")} className="rounded-full px-5 py-2 text-[14px] font-bold text-white ring-1 ring-white/20 hover:bg-white/10">
              No thanks
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Lets the privacy page reopen the banner. */
export function ConsentSettingsButton() {
  return (
    <button
      type="button"
      onClick={() => {
        try {
          localStorage.removeItem(KEY);
        } catch {}
        window.dispatchEvent(new Event("duv-consent-reopen"));
      }}
      className="font-semibold text-iris underline underline-offset-4"
    >
      Change my analytics choice
    </button>
  );
}

/**
 * Report a conversion. Cloudflare Web Analytics has no custom events, so this
 * is a no-op kept for the existing call sites.
 */
export function trackEvent(name: string, props?: Record<string, string | number | boolean>) {
  void name;
  void props;
}
