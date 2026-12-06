"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Mark";

type Item = { href: string; label: string; icon: keyof typeof ICONS };

export const NAV_GROUPS: { title: string | null; items: Item[] }[] = [
  {
    title: null,
    items: [
      { href: "/admin", label: "Dashboard", icon: "home" },
      { href: "/admin/alerts", label: "Alerts", icon: "bell" },
    ],
  },
  {
    title: "Sell",
    items: [
      { href: "/admin/orders", label: "Orders", icon: "bag" },
      { href: "/admin/shipping", label: "Shipping", icon: "truck" },
      { href: "/admin/customers", label: "Customers", icon: "people" },
      { href: "/admin/returns", label: "Returns", icon: "undo" },
      { href: "/admin/disputes", label: "Disputes", icon: "shield" },
      { href: "/admin/support", label: "Support", icon: "chat" },
    ],
  },
  {
    title: "Catalog",
    items: [
      { href: "/admin/products", label: "Products", icon: "tag" },
      { href: "/admin/categories", label: "Categories", icon: "grid" },
      { href: "/admin/discounts", label: "Discounts", icon: "percent" },
      { href: "/admin/reviews", label: "Reviews", icon: "star" },
      { href: "/admin/homepage", label: "Homepage", icon: "layout" },
      { href: "/admin/blog", label: "Blog", icon: "pen" },
    ],
  },
  {
    title: "Grow",
    items: [
      { href: "/admin/sales", label: "Sales reports", icon: "chart" },
      { href: "/admin/analytics", label: "Analytics", icon: "pulse" },
      { href: "/admin/accounting", label: "Accounting", icon: "ledger" },
      { href: "/admin/tax", label: "Sales tax", icon: "percent" },
      { href: "/admin/newsletter", label: "Newsletter", icon: "mail" },
      { href: "/admin/channels", label: "Channels", icon: "globe" },
      { href: "/admin/ebay", label: "eBay", icon: "sync" },
    ],
  },
];

const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  bag: "M5 8h14l-1 12H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2",
  truck: "M2 6h11v10H2zM13 10h4l4 4v2h-8M6 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01",
  people: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10a7 7 0 0 1 14 0M17 3.5a4 4 0 0 1 0 7.5M19 21a6 6 0 0 0-3-5.2",
  tag: "M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Zm5-4.5a1 1 0 1 0 0 .01",
  percent: "M19 5 5 19M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9Z",
  chat: "M4 5h16v11H9l-5 4V5Zm4 5h8M8 13h5",
  ledger: "M5 3h11l3 3v15H5zM9 9h6M9 13h6M9 17h4",
  shield: "M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3Z",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2Zm4 4a2 2 0 0 0 4 0",
  undo: "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3",
  pulse: "M3 12h4l3-7 4 14 3-7h4",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  star: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z",
  layout: "M3 4h18v16H3zM3 9h18M9 9v11",
  pen: "M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4",
  sync: "M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
} as const;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/");
}

function Links({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname() ?? "";
  return (
    <nav aria-label="Admin sections" className="flex flex-col gap-6">
      {NAV_GROUPS.map((g, i) => (
        <div key={i}>
          {g.title && (
            <p className="mb-2 px-3 text-[10.5px] font-bold uppercase tracking-[0.18em] text-on-ink/70">
              {g.title}
            </p>
          )}
          <ul className="flex flex-col gap-0.5">
            {g.items.map((n) => {
              const active = isActive(pathname, n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition-colors ${
                      active
                        ? "bg-lime text-ink"
                        : "text-on-ink hover:bg-ink-3 hover:text-white"
                    }`}
                  >
                    <Icon name={n.icon} />
                    {n.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Footer({ who }: { who: string }) {
  return (
    <div className="mt-auto border-t border-ink-3 pt-4">
      <p className="truncate px-3 text-[12px] text-on-ink" title={who}>
        {who}
      </p>
      <div className="mt-2 flex gap-1 px-1">
        <Link href="/" className="rounded-lg px-2 py-1.5 text-[12.5px] font-semibold text-iris-light hover:bg-ink-3 hover:text-white">
          View shop ↗
        </Link>
        {/* Cloudflare Access ends the session at this path. */}
        <a href="/cdn-cgi/access/logout" className="rounded-lg px-2 py-1.5 text-[12.5px] font-semibold text-on-ink hover:bg-ink-3 hover:text-white">
          Sign out
        </a>
      </div>
    </div>
  );
}

export function AdminSidebar({ who }: { who: string }) {
  return (
    <aside className="print:hidden sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-8 overflow-y-auto bg-ink px-3 py-6 lg:flex">
      <Link href="/admin" className="flex items-center gap-2 px-3">
        <Logo reversed />
        <span className="rounded-md bg-ink-3 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-lime">
          Staff
        </span>
      </Link>
      <Links />
      <Footer who={who} />
    </aside>
  );
}

export function AdminTopBar({ who }: { who: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const current =
    NAV_GROUPS.flatMap((g) => g.items).find((n) => isActive(pathname ?? "", n.href))?.label ?? "Admin";

  return (
    <>
      <header className="print:hidden sticky top-0 z-30 flex items-center gap-3 bg-ink px-4 py-3 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="grid h-10 w-10 place-items-center rounded-xl bg-ink-3 text-white"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <Link href="/admin" aria-label="Dashboard" className="flex items-center">
          <Logo reversed />
        </Link>
        <span className="ml-auto rounded-full bg-ink-3 px-3 py-1 text-[12.5px] font-semibold text-on-ink">
          {current}
        </span>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-ink/60 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col gap-8 overflow-y-auto bg-ink px-3 py-5 shadow-2xl">
            <div className="flex items-center justify-between px-3">
              <Logo reversed />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="grid h-9 w-9 place-items-center rounded-xl bg-ink-3 text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <Links onNavigate={() => setOpen(false)} />
            <Footer who={who} />
          </div>
        </div>
      )}
    </>
  );
}
