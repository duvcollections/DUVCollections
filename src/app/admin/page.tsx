import Link from "next/link";
import { listOrders, nowSeconds } from "@/lib/orders-admin";
import { allProducts, availability } from "@/lib/catalog";
import { photoUrls } from "@/components/ProductImage";
import { dbAvailable } from "@/lib/db";
import { money } from "@/lib/site";
import { adminOrNull } from "@/lib/access";
import { dashboardStats, type TopProduct } from "@/lib/dashboard-stats";
import {
  StatCard,
  RevenueTrend,
  OrdersPerDay,
  MoneySplit,
} from "@/components/charts/DashboardCharts";
import { TestEmailButton } from "./TestEmailButton";

export const dynamic = "force-dynamic";

const WINDOWS = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
] as const;

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ w?: string }>;
}) {
  // Defence in depth: the layout renders the sign-in notice, but without this
  // an unauthorised request would still run the queries below.
  const admin = await adminOrNull();
  if (!admin) return null;

  const { w } = await searchParams;
  const windowDays = WINDOWS.find((x) => String(x.days) === w)?.days ?? 30;

  const [orders, products, hasDb] = await Promise.all([
    // Enough history for the 90-day view plus its comparison window.
    listOrders(200).catch(() => []),
    allProducts(),
    dbAvailable(),
  ]);

  const now = nowSeconds();
  const s = dashboardStats(orders, products, now, windowDays);
  const recent = orders.filter((o) => o.status !== "unpaid").slice(0, 6);
  const needsPacking = orders.filter((o) => o.status === "paid");

  // "Today" in the store's own time zone (Texas), not UTC.
  const dayKey = (t: number) =>
    new Date(t * 1000).toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
  const todayKey = dayKey(now);
  const todays = orders.filter((o) => o.status !== "unpaid" && dayKey(o.created) === todayKey);
  const todayRevenue = todays.reduce((sum, o) => sum + o.total, 0);

  const stockWatch = products
    .filter((p) => !p.archived && availability(p) !== "in-stock")
    .sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0))
    .slice(0, 8);
  const hour = Number(
    new Date(now * 1000).toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "America/Chicago" }),
  );
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-ink px-5 py-6 text-white sm:px-8 sm:py-8">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-iris/40 blur-[90px]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-flame/25 blur-[90px]" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-semibold text-on-ink">{greeting}</p>
            <h1 className="mt-1 font-display text-[clamp(1.8rem,4vw,2.6rem)] font-extrabold leading-none tracking-[-0.035em]">
              Here&rsquo;s your store today<span className="text-flame">.</span>
            </h1>
          </div>
          {/* Plain links, not a client component: the page is already dynamic and
              a router round-trip costs less than shipping JS to swap a number. */}
          <nav aria-label="Reporting period" className="flex gap-1 rounded-full bg-ink-3 p-1">
            {WINDOWS.map((x) => {
              const active = x.days === windowDays;
              return (
                <Link
                  key={x.days}
                  href={`/admin?w=${x.days}`}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold transition-colors ${
                    active ? "bg-lime text-ink" : "text-on-ink hover:text-white"
                  }`}
                >
                  {x.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="relative mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <TodayTile
            href="/admin/orders"
            label="To pack & ship"
            value={String(needsPacking.length)}
            note={
              needsPacking.length === 0
                ? "All caught up"
                : s.oldestUnshippedHours === null
                  ? "Waiting"
                  : `Oldest ${Math.round(s.oldestUnshippedHours)}h ago`
            }
            hot={needsPacking.length > 0}
          />
          <TodayTile
            href="/admin/sales"
            label="Sales today"
            value={money(todayRevenue)}
            note={`${todays.length} order${todays.length === 1 ? "" : "s"}`}
          />
          <TodayTile
            href="/admin/products"
            label="Low stock"
            value={String(s.lowStock)}
            note={s.lowStock ? "Reorder soon" : "Stock looks healthy"}
            hot={s.lowStock > 0}
          />
          <TodayTile
            href="/admin/products"
            label="Sold out"
            value={String(s.outOfStock)}
            note={s.outOfStock ? "Hidden from buying" : "Nothing sold out"}
            hot={s.outOfStock > 0}
          />
        </div>
      </section>

      {!hasDb && (
        <p className="mt-5 rounded-2xl border-2 border-duv-amber bg-tint-jewelry p-5 text-[14px] leading-relaxed text-duv-plum">
          <strong>No database bound.</strong> Products are being read from the bundled seed file,
          and edits won&rsquo;t save. Create the D1 database and add the <code>DB</code> binding,
          then run the migration.
        </p>
      )}

      {/* ---- headline numbers ---- */}
      <h2 className="mt-8 font-display text-[13px] font-bold uppercase tracking-[0.16em] text-duv-faint-ink">
        Last {windowDays} days
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Revenue"
          value={money(s.revenue)}
          trend={s.revenueTrend}
          note={`vs previous ${windowDays} days`}
          accent={0}
        />
        <StatCard
          label="Orders"
          value={String(s.orderCount)}
          trend={s.orderTrend}
          note={`${s.unitsSold} items sold`}
          accent={1}
        />
        <StatCard
          label="Average order"
          value={money(s.averageOrder)}
          note={s.orderCount ? `across ${s.orderCount} orders` : "no orders yet"}
          accent={2}
        />
        <StatCard
          label="Awaiting dispatch"
          value={String(s.unshipped)}
          note={
            s.oldestUnshippedHours === null
              ? "nothing waiting"
              : `oldest ${Math.round(s.oldestUnshippedHours)}h`
          }
          accent={3}
        />
      </div>

      {/* ---- charts ---- */}
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <RevenueTrend series={s.series} />
        <MoneySplit split={s.split} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <OrdersPerDay series={s.series} />

        {/* ---- best sellers ---- */}
        <section className="overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-duv-line px-6 py-4">
            <h2 className="font-display text-[15px] font-extrabold tracking-tight">Best sellers</h2>
            <Link
              href="/admin/products"
              className="text-[13px] font-bold text-duv-violet underline underline-offset-4"
            >
              All products
            </Link>
          </div>

          {s.topProducts.length === 0 ? (
            <p className="px-6 py-10 text-center text-[14px] text-duv-muted">
              No sales in this period yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13.5px]">
                <thead>
                  <tr className="border-b border-duv-line text-left text-[11px] uppercase tracking-[0.12em] text-duv-faint-ink">
                    <th scope="col" className="px-6 py-2.5 font-bold">Product</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-bold">Units</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-bold">Revenue</th>
                    <th scope="col" className="px-6 py-2.5 text-right font-bold">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-duv-line">
                  {s.topProducts.map((p) => (
                    <tr key={p.title}>
                      <td className="px-6 py-3">
                        <span className="block font-semibold text-duv-plum">{p.title}</span>
                        <span className="block font-mono text-[11.5px] text-duv-faint-ink">{p.sku}</span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-duv-muted">{p.units}</td>
                      <td className="px-3 py-3 text-right font-display font-extrabold tabular-nums">
                        {money(p.revenue)}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <StockBadge p={p} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* ---- work queues ---- */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-duv-line px-6 py-4">
            <h2 className="font-display text-[15px] font-extrabold tracking-tight">Needs packing</h2>
            <Link href="/admin/orders" className="text-[13px] font-bold text-duv-violet underline underline-offset-4">
              All orders
            </Link>
          </div>
          {needsPacking.length === 0 ? (
            <p className="px-6 py-10 text-center text-[14px] text-duv-muted">
              Nothing waiting. Every paid order has shipped.
            </p>
          ) : (
            <ul className="divide-y divide-duv-line">
              {needsPacking.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-3.5 hover:bg-duv-shell"
                  >
                    <span className="font-mono text-[12.5px] font-bold">{o.ref}</span>
                    <span className="text-[13.5px]">{o.name ?? o.email}</span>
                    <span className="text-[12.5px] text-duv-faint-ink">
                      {Math.round((now - o.created) / 3600)}h ago
                    </span>
                    <span className="ml-auto font-display text-[14px] font-extrabold tabular-nums">
                      {money(o.total)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-duv-line px-6 py-4">
            <h2 className="font-display text-[15px] font-extrabold tracking-tight">Recent orders</h2>
            <Link href="/admin/sales" className="text-[13px] font-bold text-duv-violet underline underline-offset-4">
              Sales
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="px-6 py-10 text-center text-[14px] text-duv-muted">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-duv-line">
              {recent.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-3.5 hover:bg-duv-shell"
                  >
                    <span className="font-mono text-[12.5px] font-bold">{o.ref}</span>
                    <span className="text-[13.5px]">{o.name ?? o.email}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11.5px] font-bold ${
                        o.status === "shipped"
                          ? "bg-duv-mint/25 text-duv-green-ink"
                          : "bg-duv-pink/12 text-duv-pink-ink"
                      }`}
                    >
                      {o.status === "shipped" ? "Shipped" : "Paid"}
                    </span>
                    <span className="ml-auto font-display text-[14px] font-extrabold tabular-nums">
                      {money(o.total)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* ---- stock attention ---- */}
      {stockWatch.length > 0 && (
        <section className="mt-4 overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-duv-line px-5 py-4 sm:px-6">
            <h2 className="font-display text-[15px] font-extrabold tracking-tight">
              Low stock alerts
              <span className="ml-2 rounded-full bg-flame/12 px-2 py-0.5 align-middle text-[11.5px] font-bold text-flame-ink">
                {s.lowStock + s.outOfStock}
              </span>
            </h2>
            <Link href="/admin/products" className="text-[13px] font-bold text-duv-violet underline underline-offset-4">
              All products
            </Link>
          </div>
          <ul className="grid divide-y divide-duv-line sm:grid-cols-2 sm:divide-y-0">
            {stockWatch.map((p) => {
              const full = photoUrls(p.sku, p.images)[0];
              const img = full?.startsWith("/products/") ? full.replace(/\.webp$/, "-sm.webp") : full;
              const out = availability(p) === "out-of-stock";
              return (
                <li key={p.sku} className="sm:border-b sm:border-duv-line sm:odd:border-r">
                  <Link href={`/admin/products/${encodeURIComponent(p.sku)}`} className="flex items-center gap-3 px-5 py-3 hover:bg-duv-shell sm:px-6">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt="" className="h-11 w-11 shrink-0 rounded-lg bg-mist object-cover" loading="lazy" />
                    ) : (
                      <span className="h-11 w-11 shrink-0 rounded-lg bg-mist" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold text-duv-plum">{p.title}</span>
                      <span className="block font-mono text-[11.5px] text-duv-faint-ink">{p.sku}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${
                        out ? "bg-flame/15 text-flame-ink" : "bg-gold/30 text-duv-plum"
                      }`}
                    >
                      {out ? "Sold out" : `${p.stock} left`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <TestEmailButton to={admin.email} />
      </section>
    </>
  );
}

function TodayTile({
  href,
  label,
  value,
  note,
  hot = false,
}: {
  href: string;
  label: string;
  value: string;
  note: string;
  hot?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`group rounded-2xl border p-4 transition-colors sm:p-5 ${
        hot ? "border-lime/40 bg-ink-2 hover:border-lime" : "border-ink-3 bg-ink-2/60 hover:border-iris-light"
      }`}
    >
      <span className="flex items-center gap-2 text-[12.5px] font-semibold text-on-ink">
        {hot && <span className="h-2 w-2 rounded-full bg-lime" aria-hidden />}
        {label}
      </span>
      <span className="mt-2 block font-display text-[clamp(1.6rem,3.5vw,2.2rem)] font-extrabold leading-none tracking-[-0.03em] tabular-nums">
        {value}
      </span>
      <span className="mt-2 block text-[12px] text-on-ink">{note}</span>
    </Link>
  );
}

/** Status is never colour alone — the word carries the meaning. */
function StockBadge({ p }: { p: TopProduct }) {
  if (p.status === "out-of-stock") {
    return (
      <span className="rounded-full bg-duv-coral/15 px-2.5 py-1 text-[11.5px] font-bold text-duv-coral">
        Out of stock
      </span>
    );
  }
  if (p.status === "low-stock") {
    return (
      <span className="rounded-full bg-duv-amber/25 px-2.5 py-1 text-[11.5px] font-bold text-duv-plum">
        Low · {p.stock}
      </span>
    );
  }
  return (
    <span className="rounded-full bg-duv-mint/25 px-2.5 py-1 text-[11.5px] font-bold text-duv-green-ink">
      {p.stock === null ? "Not tracked" : `${p.stock} left`}
    </span>
  );
}
