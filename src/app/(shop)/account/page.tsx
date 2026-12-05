import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { currentCustomer, listAddresses } from "@/lib/account";
import { listOrdersForEmail } from "@/lib/orders-admin";
import { signOrderToken, nowMs } from "@/lib/order-token";
import { money } from "@/lib/site";
import { SignIn } from "./SignIn";
import { AddressButtons, AddressForm, SignOutButton } from "./AccountActions";

export const metadata: Metadata = { title: "Your account", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const LABEL: Record<string, string> = { paid: "Being packed", shipped: "Shipped", refunded: "Refunded" };

export default async function AccountPage() {
  const email = await currentCustomer();
  if (!email) {
    return (
      <>
        <PageHeader eyebrow="Account" title="Your orders," accent="in one place." lede="Sign in with just your email to see past orders, reorder in one tap and save addresses." compact />
        <div className="px-4 py-12 sm:px-6">
          <SignIn />
          <p className="mt-6 text-center text-[13.5px] text-duv-muted">
            You don&rsquo;t need an account to order — checkout works as a guest.
          </p>
        </div>
      </>
    );
  }

  const [orders, addresses] = await Promise.all([
    listOrdersForEmail(email).catch(() => []),
    listAddresses(email),
  ]);
  const links = await Promise.all(orders.map(async (o) => encodeURIComponent(await signOrderToken(o.id, nowMs()))));

  return (
    <>
      <section className="bg-ink text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-4 px-4 py-12 sm:px-6">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-lime">Your account</p>
            <h1 className="mt-2 font-display text-[clamp(2rem,5vw,3.2rem)] font-extrabold leading-none tracking-[-0.04em]">Welcome back</h1>
            <p className="mt-2 text-on-ink">{email}</p>
          </div>
          <SignOutButton />
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="orders">
          <h2 id="orders" className="font-display text-2xl font-extrabold tracking-[-0.03em]">Orders</h2>
          {orders.length === 0 ? (
            <p className="mt-4 rounded-[24px] bg-white p-6 text-duv-muted ring-1 ring-ink/8">
              No orders with this email yet. <Link href="/shop" className="font-bold text-iris underline underline-offset-4">Start shopping</Link>
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {orders.map((o, i) => {
                const restore = o.skus.map((l) => `${l.sku}x${l.qty}`).join(",");
                return (
                  <li key={o.id} className="rounded-[24px] bg-white p-5 ring-1 ring-ink/8">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-mono text-[13px] font-bold text-iris">#{o.ref}</p>
                      <p className="text-[12.5px] text-duv-faint-ink">
                        {new Date(o.created * 1000).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "America/Chicago" })}
                      </p>
                    </div>
                    <p className="mt-1 text-[14px] text-ink/85">
                      {o.items.map((it) => `${it.qty} × ${it.title}`).join(" · ")}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-[14px]">
                        <span className="font-display text-[17px] font-extrabold">{money(o.total)}</span>{" "}
                        <span className="ml-2 rounded-full bg-mist px-2.5 py-0.5 text-[12px] font-bold text-duv-muted">{LABEL[o.status] ?? o.status}</span>
                      </p>
                      <div className="flex flex-wrap gap-2 text-[13px] font-bold">
                        <a href={`/orders?t=${links[i]}`} className="rounded-full border border-duv-line px-3.5 py-1.5 hover:border-ink">Track</a>
                        <a href={`/receipt?t=${links[i]}`} className="rounded-full border border-duv-line px-3.5 py-1.5 hover:border-ink">Receipt</a>
                        {restore && (
                          <a href={`/cart?restore=${encodeURIComponent(restore)}`} className="rounded-full bg-ink px-3.5 py-1.5 text-white hover:bg-iris">Buy again</a>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="addresses">
          <h2 id="addresses" className="font-display text-2xl font-extrabold tracking-[-0.03em]">Saved addresses</h2>
          <p className="mt-1 text-[13.5px] text-duv-muted">Your default address is filled in at checkout.</p>
          <ul className="mt-4 space-y-3">
            {addresses.map((a) => (
              <li key={a.id} className="rounded-[24px] bg-white p-5 text-[14px] leading-relaxed ring-1 ring-ink/8">
                {a.isDefault && <span className="mb-2 inline-block rounded-full bg-lime px-2.5 py-0.5 text-[11px] font-bold">Default</span>}
                <p className="font-semibold">{a.name}</p>
                <p className="text-duv-muted">{a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />{a.city}, {a.state} {a.zip}</p>
                <AddressButtons id={a.id} isDefault={a.isDefault} />
              </li>
            ))}
          </ul>
          <div className="mt-4"><AddressForm /></div>
        </section>
      </div>
    </>
  );
}
