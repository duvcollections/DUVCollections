import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Mark";

export const metadata: Metadata = {
  title: "Staff sign-in · DUV Collections",
  robots: { index: false, follow: false },
};

const STEPS = [
  { n: "1", t: "Enter your work email", d: "Use the address the owner added to the staff list." },
  { n: "2", t: "Check your inbox", d: "A 6-digit code arrives within a minute. It expires after 10 minutes." },
  { n: "3", t: "You're in", d: "Orders, products, shipping and reports — one place." },
];

export default function StaffPage() {
  return (
    <main id="main" className="relative min-h-dvh overflow-hidden bg-ink text-white">
      <div aria-hidden className="pointer-events-none absolute -left-48 -top-48 h-[36rem] w-[36rem] rounded-full bg-iris/35 blur-[140px]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -right-40 h-[34rem] w-[34rem] rounded-full bg-flame/25 blur-[140px]" />
      <div aria-hidden className="bg-grid-ink pointer-events-none absolute inset-0 opacity-40" />

      <div className="relative mx-auto flex min-h-dvh max-w-6xl flex-col px-5 py-6 sm:px-8">
        <header className="flex items-center justify-between">
          <Link href="/" aria-label="DUV Collections home">
            <Logo reversed />
          </Link>
          <Link href="/" className="text-[13.5px] font-semibold text-on-ink hover:text-white">
            ← Back to the shop
          </Link>
        </header>

        <div className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-ink-3 px-3 py-1 text-[11.5px] font-bold uppercase tracking-[0.18em] text-lime">
              <span className="h-1.5 w-1.5 rounded-full bg-lime" /> Staff only
            </span>
            <h1 className="mt-5 font-display text-[clamp(2.4rem,6vw,4.2rem)] font-extrabold leading-[0.98] tracking-[-0.045em]">
              Run the store<span className="text-flame">.</span>
              <br />
              <span className="text-spectrum">From anywhere.</span>
            </h1>
            <p className="mt-5 max-w-md text-[16px] leading-relaxed text-on-ink">
              Sign in with a one-time code sent to your work email. No passwords to remember,
              nothing to leak.
            </p>
          </div>

          <div className="rounded-3xl border border-ink-3 bg-ink-2/85 p-6 shadow-2xl backdrop-blur sm:p-8">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.03em]">Staff sign-in</h2>
            <p className="mt-2 text-[14px] text-on-ink">Secured by Cloudflare Access.</p>

            <ol className="mt-6 flex flex-col gap-4">
              {STEPS.map((s) => (
                <li key={s.n} className="flex gap-4">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-iris font-display text-[14px] font-extrabold">
                    {s.n}
                  </span>
                  <span>
                    <span className="block text-[14.5px] font-bold">{s.t}</span>
                    <span className="block text-[13px] leading-relaxed text-on-ink">{s.d}</span>
                  </span>
                </li>
              ))}
            </ol>

            {/* A plain link: /admin sits behind Cloudflare Access, which shows the
                email-code sign-in and then sends the person straight on. */}
            <a href="/admin" className="btn btn-lime mt-8 w-full justify-center text-[15px]">
              Continue to sign-in →
            </a>
            <p className="mt-5 text-center text-[12.5px] text-on-ink/80">
              Not staff? <Link href="/contact" className="font-semibold text-iris-light underline underline-offset-4">Contact the store</Link> instead.
            </p>
          </div>
        </div>

        <footer className="text-[12px] text-on-ink/70">© DUV Collections</footer>
      </div>
    </main>
  );
}
