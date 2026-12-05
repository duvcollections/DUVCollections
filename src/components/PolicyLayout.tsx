import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { site } from "@/lib/site";

const POLICIES = [
  { href: "/policies/shipping", label: "Shipping" },
  { href: "/policies/returns", label: "Returns & Refunds" },
  { href: "/policies/payment", label: "Payment" },
  { href: "/policies/privacy", label: "Privacy" },
  { href: "/policies/terms", label: "Terms & Conditions" },
];

export function PolicyLayout({
  title,
  lede,
  current,
  children,
}: {
  title: string;
  lede: string;
  current: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <PageHeader eyebrow="Policies" title={title} lede={lede} compact />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
        <Breadcrumbs
          trail={[{ href: "/", label: "Home" }, { label: title }]}
        />
        <div className="grid gap-8 lg:grid-cols-[240px_1fr] lg:gap-12">
          <nav aria-label="All policies" className="lg:sticky lg:top-24 lg:self-start lg:rounded-[24px] lg:bg-white lg:p-4 lg:ring-1 lg:ring-ink/8">
            <h2 className="px-1 text-[11px] font-bold uppercase tracking-[0.15em] text-duv-faint-ink">
              All policies
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2 lg:flex-col lg:gap-0">
              {POLICIES.map((p) => (
                <li key={p.href}>
                  <Link
                    href={p.href}
                    aria-current={p.href === current ? "page" : undefined}
                    className={`block rounded-full px-4 py-2.5 text-[14px] font-semibold transition-colors ${
                      p.href === current
                        ? "bg-ink text-white"
                        : "bg-white text-duv-muted ring-1 ring-ink/8 hover:text-ink lg:bg-transparent lg:ring-0 lg:hover:bg-mist"
                    }`}
                  >
                    {p.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-5 px-1 text-[12.5px] leading-relaxed text-duv-faint-ink">
              Last updated {site.policiesLastUpdated}
            </p>
          </nav>

          <div className="prose-duv max-w-none rounded-[28px] bg-white p-6 ring-1 ring-ink/8 sm:p-10 lg:max-w-[820px]">
            {children}

            <hr className="rule-ink my-12" />
            <h2>Questions about this policy</h2>
            <p>
              Email{" "}
              <a href={`mailto:${site.contact.support}`}>{site.contact.support}</a> and a person
              will answer — usually {site.contact.responseTime}. We are open{" "}
              {site.contact.hours}.
            </p>
            <p className="text-[13.5px]">
              <strong>{site.legalName}</strong>
              <br />
              A limited liability company registered in the State of {site.governingState},
              United States.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
