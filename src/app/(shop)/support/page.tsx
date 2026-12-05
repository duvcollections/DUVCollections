import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { ContactForm } from "../contact/ContactForm";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Support",
  description: "Get help with an order, a return or a product. A real person at DUV Collections replies to every message.",
  alternates: { canonical: "/support" },
};

const QUICK = [
  { href: "/orders", title: "Track an order", body: "Live tracking with just your order number and email." },
  { href: "/policies/returns", title: "Returns & refunds", body: `${site.policy.returnWindowDays} days from delivery. How it works, step by step.` },
  { href: "/policies/shipping", title: "Shipping", body: `Free on orders $${site.policy.freeShippingThreshold}+. Live rates below that.` },
  { href: "/faq", title: "FAQ", body: "Quick answers to the questions we get most." },
];

export default function SupportPage() {
  return (
    <>
      <PageHeader
        eyebrow="Support"
        title="How can we"
        accent="help?"
        lede={`Most answers are one click away. If not, send us a message — a person replies ${site.contact.responseTime}.`}
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK.map((q) => (
            <li key={q.href}>
              <Link href={q.href} className="group flex h-full flex-col rounded-[24px] bg-white p-6 ring-1 ring-ink/8 transition-shadow hover:shadow-card">
                <span className="font-display text-[19px] font-extrabold tracking-tight group-hover:text-iris">{q.title} →</span>
                <span className="mt-2 text-[14px] leading-relaxed text-duv-muted">{q.body}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-start">
          <section aria-labelledby="write">
            <h2 id="write" className="font-display text-[clamp(1.6rem,3vw,2.2rem)] font-extrabold tracking-[-0.035em]">
              Send us a message
            </h2>
            <p className="mt-1 mb-5 text-[14.5px] text-duv-muted">
              You&rsquo;ll get a ticket number by email, and every reply arrives from {site.contact.supportFrom}.
            </p>
            <ContactForm />
          </section>
          <aside className="rounded-[28px] bg-ink p-7 text-white">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-lime">Prefer email?</p>
            <a href={`mailto:${site.contact.support}`} className="mt-3 block font-display text-[22px] font-extrabold underline decoration-2 underline-offset-4">
              {site.contact.support}
            </a>
            <p className="mt-4 text-[14px] leading-relaxed text-on-ink">
              Open {site.contact.hours}. Quote your order number if you have one — it saves a round trip.
            </p>
            <p className="mt-4 text-[14px] leading-relaxed text-on-ink">
              Wholesale or a custom print job? <Link href="/custom-printing" className="font-bold text-lime underline underline-offset-4">Start here</Link>.
            </p>
          </aside>
        </div>
      </div>
    </>
  );
}
