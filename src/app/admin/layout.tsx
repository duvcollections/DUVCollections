import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin, AccessError } from "@/lib/access";
import { Logo } from "@/components/Mark";
import { AdminSidebar, AdminTopBar } from "./AdminNav";
import { openAlerts } from "@/lib/monitor";

export const metadata: Metadata = {
  title: { default: "Staff", template: "%s · DUV Staff" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  let who: string;
  try {
    who = (await requireAdmin()).email;
  } catch (err) {
    const message = err instanceof AccessError ? err.message : "Unexpected error.";
    return <NotSignedIn message={message} />;
  }

  return (
    <div className="admin flex min-h-dvh bg-paper print:block print:bg-white">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <AdminSidebar who={who} />
      <div className="min-w-0 flex-1">
        <AdminTopBar who={who} />
        <AlertBanner />
        <main id="main" className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}

function NotSignedIn({ message }: { message: string }) {
  return (
    <main id="main" className="relative grid min-h-dvh place-items-center overflow-hidden bg-ink px-5 py-16">
      <div aria-hidden className="pointer-events-none absolute -left-40 -top-40 h-[30rem] w-[30rem] rounded-full bg-iris/30 blur-[120px]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-40 h-[30rem] w-[30rem] rounded-full bg-flame/25 blur-[120px]" />
      <div className="relative w-full max-w-md rounded-3xl border border-ink-3 bg-ink-2/80 p-8 backdrop-blur">
        <Logo reversed />
        <h1 className="mt-8 font-display text-3xl font-extrabold tracking-[-0.03em] text-white">
          Staff sign-in needed
        </h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-on-ink">{message}</p>
        <a href="/staff" className="btn btn-lime mt-7 w-full justify-center">
          Go to staff sign-in
        </a>
        <p className="mt-6 text-[12.5px] leading-relaxed text-on-ink/80">
          Signed in but still seeing this? Your email has to be on the staff list. Ask the store
          owner to add it.
        </p>
        <Link href="/" className="mt-6 inline-block text-[13px] font-semibold text-iris-light underline underline-offset-4">
          Back to the shop
        </Link>
      </div>
    </main>
  );
}

/** A thin strip across every admin page while anything needs attention. */
async function AlertBanner() {
  const alerts = (await openAlerts()).filter((a) => a.severity !== "info");
  if (alerts.length === 0) return null;
  const urgent = alerts.filter((a) => a.severity === "urgent").length;
  return (
    <Link
      href="/admin/alerts"
      className={`block px-4 py-2.5 text-center text-[13.5px] font-bold print:hidden ${urgent ? "bg-flame text-white" : "bg-gold text-ink"}`}
    >
      {urgent ? `${urgent} urgent issue${urgent === 1 ? "" : "s"}` : `${alerts.length} thing${alerts.length === 1 ? "" : "s"} need${alerts.length === 1 ? "s" : ""} attention`}
      {" "}— {alerts[0].title} →
    </Link>
  );
}
