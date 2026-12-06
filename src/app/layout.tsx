import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { site } from "@/lib/site";

// Self-hosted: the storefront makes no third-party font request, which keeps
// the page fast and keeps visitor IPs off someone else's server.
const body = localFont({
  variable: "--font-body",
  display: "swap",
  src: [
    { path: "../fonts/inter-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/inter-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/inter-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/inter-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
});

// Display face. Bricolage Grotesque has the slightly quirky, inky terminals
// that keep big headlines from reading as a generic tech template.
const head = localFont({
  variable: "--font-head",
  display: "swap",
  src: [
    { path: "../fonts/bricolage-grotesque-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/bricolage-grotesque-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../fonts/bricolage-grotesque-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s · ${site.name}`,
  },
  description:
    "All kinds of products from one trusted US store: DTF and heat transfer papers and printing " +
    "materials, jewelry, sunglasses, men's collection, gifts and more. Shipped from Texas by DUV Prints and Gifts USA LLC.",
  applicationName: site.name,
  openGraph: {
    type: "website",
    url: site.url,
    siteName: site.name,
    title: `${site.name} — ${site.tagline}`,
    description:
      "All kinds of products — printing supplies, jewelry, sunglasses, men's collection, gifts and more. Shipped from the USA.",
  },
  icons: { icon: "/favicon.ico", apple: "/brand/icon/apple-touch-icon-180.png" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0F0D1F",
  width: "device-width",
  initialScale: 1,
};

/**
 * Root layout: document shell only.
 *
 * The shop chrome (header, footer, cart) lives in `(shop)/layout.tsx` and the
 * admin has its own. Keeping them apart is why /admin no longer renders a
 * storefront nav and a Cart button above the dashboard — and why admin pages
 * no longer load the whole catalogue just to hydrate a cart nobody uses there.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${body.variable} ${head.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
