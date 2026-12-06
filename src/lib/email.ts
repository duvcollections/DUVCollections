import { parseBody, type Inline } from "@/lib/blog";
import { Resend } from "resend";
import { secret } from "@/lib/stripe";
import { site, money } from "@/lib/site";
import { orderTrackingLink } from "@/lib/order-token";

/**
 * Transactional email. Only ever sent about an order the customer placed, or in
 * reply to a message they sent us — never marketing, and never to an address we
 * weren't given directly.
 */

// The DUV palette, as plain hex — email clients ignore CSS variables.
const INK = {
  plum: "#0f0d1f", // ink
  muted: "#5b5775",
  faint: "#8d88a6",
  pink: "#e0244c", // flame-deep: passes contrast on white for small caps text
  line: "#e6e2ef",
  shell: "#f7f5f1", // paper
  link: "#6246ff", // iris
  lime: "#d4ff4a",
};

async function client(): Promise<Resend | null> {
  try {
    return new Resend(await secret("RESEND_API_KEY"));
  } catch {
    return null;
  }
}

const NOT_CONFIGURED = "Email isn't configured yet (RESEND_API_KEY missing).";

export type SendResult = { ok: true } | { ok: false; error: string };

/**
 * Every message uses the same shell, so one style change lands everywhere.
 *
 * Built with tables and inline styles because that is what email clients
 * actually support — Outlook renders with Word's engine, and flexbox, grid and
 * <style> blocks are all unreliable there. The logo is a hosted PNG rather than
 * an SVG for the same reason: SVG fails silently in Outlook and Gmail's app.
 *
 * `preheader` is the grey line the inbox shows next to the subject. Left unset
 * it grabs whatever text comes first, which is usually a stray fragment, so
 * every message sets it deliberately.
 */
function shell(opts: {
  eyebrow: string;
  heading: string;
  body: string;
  preheader?: string;
  /** Internal mail skips the shop footer — it isn't marketing to yourself. */
  internal?: boolean;
  /** Replaces the "you placed an order" footer line, for mail that isn't about an order. Trusted HTML. */
  footer?: string;
}): string {
  const preheader = opts.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;
        mso-hide:all">${escapeHtml(opts.preheader)}</div>`
    : "";

  const shopFooter = opts.internal
    ? ""
    : `
      <tr><td style="padding:0 32px">
        <table role="presentation" width="100%" style="border-collapse:collapse;
          border-top:1px solid ${INK.line}">
          <tr><td style="padding:24px 0 0">
            <p style="font-size:11px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;
              color:${INK.faint};margin:0 0 12px">Keep shopping</p>
            <p style="margin:0;font-size:14px;line-height:2">
              <a href="${site.url}/shop/printing-supplies" style="color:${INK.link};text-decoration:none">Printing supplies</a>
              <span style="color:${INK.line}"> &nbsp;·&nbsp; </span>
              <a href="${site.url}/shop/jewelry" style="color:${INK.link};text-decoration:none">Jewelry</a>
              <span style="color:${INK.line}"> &nbsp;·&nbsp; </span>
              <a href="${site.url}/shop/mens" style="color:${INK.link};text-decoration:none">Men's</a>
              <span style="color:${INK.line}"> &nbsp;·&nbsp; </span>
              <a href="${site.url}/shop" style="color:${INK.link};text-decoration:none">Shop all</a>
              <span style="color:${INK.line}"> &nbsp;·&nbsp; </span>
              <a href="${site.url}/custom-printing" style="color:${INK.link};text-decoration:none">Custom printing</a>
            </p>
          </td></tr>
        </table>
      </td></tr>`;

  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(opts.heading)}</title>
</head>
<body style="margin:0;padding:0;background:${INK.shell};
  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;
  color:${INK.plum};-webkit-font-smoothing:antialiased">
${preheader}
<table role="presentation" width="100%" style="border-collapse:collapse;background:${INK.shell}">
  <tr><td align="center" style="padding:32px 16px">

    <table role="presentation" width="600" style="width:100%;max-width:600px;border-collapse:collapse">

      <!-- card -->
      <tr><td style="background:#ffffff;border:1px solid ${INK.line};border-radius:20px">
        <table role="presentation" width="100%" style="border-collapse:collapse">

          <!-- masthead: the reversed logo on the brand ink -->
          <tr><td style="background:${INK.plum};border-radius:19px 19px 0 0;padding:22px 32px">
            <a href="${site.url}" style="text-decoration:none">
              <img src="${site.url}/brand/logo/duv-logo-reversed.png" width="150" alt="${escapeHtml(site.name)}"
                style="display:block;width:150px;max-width:150px;height:auto;border:0">
            </a>
          </td></tr>
          <tr><td style="height:4px;background:#ff4f6e;background-image:linear-gradient(90deg,#ff4f6e,#6246ff);
            font-size:0;line-height:0">&nbsp;</td></tr>

          <tr><td style="padding:32px 32px 0">
            <p style="font-size:11px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;
              color:${INK.pink};margin:0">${escapeHtml(opts.eyebrow)}</p>
            <h1 style="font-size:28px;line-height:1.15;letter-spacing:-.02em;margin:12px 0 0;
              color:${INK.plum};font-weight:800">${escapeHtml(opts.heading)}</h1>
          </td></tr>

          <tr><td style="padding:0 32px 8px">${opts.body}</td></tr>

          ${shopFooter}

          <tr><td style="padding:28px 32px 32px">
            <p style="font-size:11.5px;color:${INK.faint};margin:0;line-height:1.7">
              ${
                opts.footer
                  ? opts.footer
                  : opts.internal
                  ? `Sent to you by your own shop because a payment cleared. ` +
                    `${escapeHtml(site.name)} admin notification.`
                  : `${escapeHtml(site.legalName)} · ${escapeHtml(site.contact.support)}<br>` +
                    `You're receiving this because you placed an order at duvcollections.com. ` +
                    `This is a one-off notification about that order, not a mailing list.`
              }
            </p>
          </td></tr>

        </table>
      </td></tr>

      ${
        opts.internal
          ? ""
          : `<tr><td style="padding:20px 8px 0;text-align:center">
        <p style="font-size:11.5px;color:${INK.faint};margin:0;line-height:1.6">
          Shipped from the USA · ${escapeHtml(site.external.ebayOrders)} orders,
          ${escapeHtml(site.external.ebayFeedback)} feedback on eBay
        </p>
      </td></tr>`
      }

    </table>
  </td></tr>
</table>
</body></html>`;
}

const button = (href: string, label: string) =>
  `<a href="${href}" style="display:inline-block;background:${INK.lime};color:${INK.plum};
    text-decoration:none;font-weight:800;padding:14px 28px;border-radius:999px">${escapeHtml(label)}</a>`;

/** The quieter companion to `button`, for a second action. */
const ghostButton = (href: string, label: string) =>
  `<a href="${href}" style="display:inline-block;background:#ffffff;color:${INK.plum};
    border:2px solid ${INK.plum};text-decoration:none;font-weight:700;padding:12px 24px;
    border-radius:999px">${escapeHtml(label)}</a>`;

/**
 * Link to the printable, branded receipt. Same signed token as the tracking
 * link, so it opens without an account and expires the same way.
 */
async function receiptLink(sessionId: string, nowMs: number): Promise<string> {
  const tracking = await orderTrackingLink(site.url, sessionId, nowMs);
  return tracking.includes("?t=") ? tracking.replace("/orders?t=", "/receipt?t=") : `${site.url}/orders`;
}

/**
 * The order summary block.
 *
 * Shows a breakdown when the figures are supplied. "Total paid" alone invites
 * "why is it $15.13 when the pendant was $7.99" — which is a support email that
 * a shipping and tax line would have prevented.
 */
const itemTable = (
  items: { title: string; qty: number; amount?: number }[],
  total: number,
  caption: string,
  breakdown?: { subtotal: number; shipping: number; tax: number },
) => {
  const rows = items
    .map(
      (i) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid ${INK.line};font-size:14px;
          color:${INK.plum};line-height:1.4">${escapeHtml(i.title)}
          <span style="color:${INK.faint}">× ${i.qty}</span></td>
        <td style="padding:10px 0;border-bottom:1px solid ${INK.line};text-align:right;
          font-size:14px;color:${INK.plum};font-weight:600;white-space:nowrap">${
            i.amount === undefined ? "" : money(i.amount)
          }</td>
      </tr>`,
    )
    .join("");

  const line = (label: string, value: string, strong = false) => `<tr>
      <td style="padding:${strong ? "12px 0 0" : "6px 0 0"};font-size:${strong ? "15px" : "13.5px"};
        color:${strong ? INK.plum : INK.muted};font-weight:${strong ? "700" : "400"}">${label}</td>
      <td style="padding:${strong ? "12px 0 0" : "6px 0 0"};text-align:right;
        font-size:${strong ? "15px" : "13.5px"};color:${strong ? INK.plum : INK.muted};
        font-weight:${strong ? "700" : "500"};white-space:nowrap">${value}</td>
    </tr>`;

  const totals = breakdown
    ? line("Subtotal", money(breakdown.subtotal)) +
      line("Shipping", breakdown.shipping === 0 ? "Free" : money(breakdown.shipping)) +
      (breakdown.tax > 0 ? line("Sales tax", money(breakdown.tax)) : "") +
      line("Total paid", money(total), true)
    : line("Total paid", money(total), true);

  return `
  <div style="margin:28px 0;padding:20px;background:${INK.shell};border-radius:14px">
    <p style="font-size:11px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;
      color:${INK.faint};margin:0 0 4px">${escapeHtml(caption)}</p>
    <table role="presentation" width="100%" style="border-collapse:collapse">
      ${rows}
      ${totals}
    </table>
  </div>`;
};

const helpLine = (ref: string) => `
  <p style="font-size:13px;color:${INK.muted};line-height:1.7">
    Something not right? Reply to this email or write to
    <a href="mailto:${site.contact.support}" style="color:${INK.link}">${site.contact.support}</a>,
    quoting ${escapeHtml(ref)}.
    You have ${site.policy.returnWindowDays} days from delivery to start a return.</p>`;

/* ------------------------------------------------------------------ order confirmation */

export type ConfirmationEmail = {
  to: string;
  name: string | null;
  orderRef: string;
  sessionId: string;
  items: { title: string; qty: number; amount?: number }[];
  total: number;
  nowMs: number;
  /** Optional: shows a subtotal/shipping/tax breakdown instead of a bare total. */
  breakdown?: { subtotal: number; shipping: number; tax: number };
  /** Optional: rendered as the delivery address so the customer can check it. */
  addressLines?: string[];
};

/**
 * Sent the moment payment clears. This IS the receipt — Stripe's own receipt
 * emails are switched off — and it carries the tracking link, so the customer never has to type an order
 * reference into a form to find out where their parcel is.
 */
export async function sendConfirmationEmail(o: ConfirmationEmail): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };

  const link = await orderTrackingLink(site.url, o.sessionId, o.nowMs);
  const receipt = await receiptLink(o.sessionId, o.nowMs);

  const contactHref = `${site.url}/contact?ref=${encodeURIComponent(o.orderRef)}&topic=${encodeURIComponent("Order or delivery question")}`;

  const address = o.addressLines?.length
    ? `
      <div style="margin:0 0 28px;padding:18px 20px;border:1px solid ${INK.line};border-radius:14px">
        <p style="font-size:11px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;
          color:${INK.faint};margin:0 0 8px">Delivering to</p>
        <p style="margin:0;font-size:14px;line-height:1.6;color:${INK.plum}">
          ${o.addressLines.map((l) => escapeHtml(l)).join("<br>")}</p>
        <p style="margin:10px 0 0;font-size:12.5px;color:${INK.muted};line-height:1.6">
          Wrong address? Tell us before the label is printed and we'll change it free.</p>
      </div>`
    : "";

  const html = shell({
    eyebrow: "Order confirmed",
    heading: "Thanks — we've got your order",
    preheader: `${o.orderRef} · ${money(o.total)} · dispatched within ${site.policy.handlingDays}`,
    body: `
      <p style="font-size:16px;line-height:1.65;color:${INK.muted};margin:16px 0 0">
        ${o.name ? `Hi ${escapeHtml(o.name.split(" ")[0])}, w` : "W"}e're packing
        <strong style="color:${INK.plum}">${escapeHtml(o.orderRef)}</strong> now.</p>

      <!-- The three things every customer wants to know, without reading a paragraph. -->
      <table role="presentation" width="100%" style="border-collapse:collapse;margin:24px 0 4px">
        <tr>
          <td width="50%" style="padding:14px 16px;background:${INK.shell};border-radius:12px;
            vertical-align:top">
            <p style="font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;
              color:${INK.faint};margin:0 0 4px">Dispatch</p>
            <p style="font-size:14px;font-weight:700;color:${INK.plum};margin:0">
              ${site.policy.handlingDays}</p>
          </td>
          <td width="8" style="font-size:0">&nbsp;</td>
          <td width="50%" style="padding:14px 16px;background:${INK.shell};border-radius:12px;
            vertical-align:top">
            <p style="font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;
              color:${INK.faint};margin:0 0 4px">Then delivery</p>
            <p style="font-size:14px;font-weight:700;color:${INK.plum};margin:0">
              ${site.policy.deliveryEstimate.replace(" after dispatch", "")}</p>
          </td>
        </tr>
      </table>

      <p style="font-size:14px;line-height:1.65;color:${INK.muted};margin:20px 0 0">
        You'll get a tracking number by email the moment the label is bought.</p>

      <div style="margin:24px 0 8px">${button(link, "Track this order")}
        <span style="display:inline-block;width:8px"></span>${ghostButton(receipt, "Download receipt")}</div>
      <p style="font-size:12.5px;color:${INK.faint};line-height:1.6;margin:0 0 4px">
        No reference to type, no account to create. The link stays live for months.</p>

      ${itemTable(o.items, o.total, "Your order", o.breakdown)}

      ${address}

      <div style="padding:18px 20px;background:${INK.shell};border-radius:14px">
        <p style="font-size:14px;font-weight:700;color:${INK.plum};margin:0 0 6px">
          Something not right?</p>
        <p style="font-size:13.5px;color:${INK.muted};line-height:1.65;margin:0 0 14px">
          Your reference is filled in already — just tell us what's wrong. You have
          ${site.policy.returnWindowDays} days from delivery to start a return.</p>
        <a href="${contactHref}" style="display:inline-block;background:#ffffff;
          border:2px solid ${INK.plum};color:${INK.plum};text-decoration:none;font-weight:700;
          font-size:13.5px;padding:10px 22px;border-radius:999px">Contact us about this order</a>
      </div>`,
  });

  return send(resend, {
    to: o.to,
    subject: `We've got your ${site.name} order — ${o.orderRef}`,
    html,
  });
}

/* ------------------------------------------------------------------------- shipped */

export type ShippedEmail = {
  to: string;
  name: string | null;
  orderRef: string;
  sessionId: string;
  carrier: string;
  tracking: string;
  trackingUrl: string | null;
  items: { title: string; qty: number }[];
  total: number;
  nowMs: number;
};

export async function sendShippedEmail(o: ShippedEmail): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };

  const link = await orderTrackingLink(site.url, o.sessionId, o.nowMs);

  const trackBlock = o.trackingUrl
    ? button(o.trackingUrl, "Track your parcel")
    : `<p style="font-family:ui-monospace,Menlo,monospace;font-size:18px;font-weight:700;color:${INK.plum}">
        ${escapeHtml(o.tracking)}</p>`;

  const html = shell({
    eyebrow: site.name,
    heading: "Your order is on its way",
    body: `
      <p style="font-size:16px;line-height:1.6;color:${INK.muted}">
        ${o.name ? `Hi ${escapeHtml(o.name.split(" ")[0])}, y` : "Y"}our order
        <strong style="color:${INK.plum}">${escapeHtml(o.orderRef)}</strong> shipped today
        via ${escapeHtml(o.carrier)}.</p>
      <div style="margin:28px 0">${trackBlock}</div>
      <p style="font-size:13px;color:${INK.muted};line-height:1.6">
        ${escapeHtml(o.carrier)} tracking number
        <strong style="color:${INK.plum};font-family:ui-monospace,Menlo,monospace">${escapeHtml(o.tracking)}</strong>.
        Tracking can take a few hours to show its first scan — that's the carrier, not the parcel.
        Delivery normally takes ${site.policy.deliveryEstimate}.</p>
      <p style="font-size:13px;color:${INK.muted};line-height:1.6">
        Or see everything about this order on
        <a href="${link}" style="color:${INK.link}">your order page</a>.</p>
      ${itemTable(o.items, o.total, "In this parcel")}
      <p style="font-size:13.5px;color:${INK.muted};line-height:1.6;margin-top:20px">
        Once it arrives, we'd love to hear what you think —
        <a href="${link.replace("/orders?t=", "/review?t=")}" style="color:${INK.link};font-weight:700">leave a quick review</a>.</p>
      ${helpLine(o.orderRef)}`,
  });

  return send(resend, {
    to: o.to,
    subject: `Your ${site.name} order has shipped — ${o.orderRef}`,
    html,
  });
}

/* ------------------------------------------------------------------ contact enquiry */

export type ContactEmail = {
  name: string;
  from: string;
  topic: string;
  orderRef: string | null;
  message: string;
};

/**
 * A message from the contact form, delivered to the inbox that handles enquiries.
 *
 * Sent *from* our own verified domain with `replyTo` set to the customer, never
 * from their address. Forging their address would fail our own SPF and DKIM and
 * land the message in spam — which is exactly the failure mode where you never
 * find out you missed a sale.
 */
export async function sendContactEmail(c: ContactEmail & { ticket?: string; threadId?: number }): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };

  const row = (k: string, v: string) =>
    `<tr><td style="padding:6px 14px 6px 0;color:${INK.faint};white-space:nowrap">${escapeHtml(k)}</td>
      <td style="padding:6px 0;color:${INK.plum};font-weight:600">${escapeHtml(v)}</td></tr>`;

  const html = shell({
    eyebrow: "Contact form",
    heading: c.topic,
    body: `
      <table style="width:100%;border-collapse:collapse;margin:24px 0;font-size:14px">
        ${row("From", `${c.name} <${c.from}>`)}
        ${c.orderRef ? row("Order", c.orderRef) : ""}
      </table>
      <div style="border-left:3px solid ${INK.line};padding:4px 0 4px 16px;font-size:15px;
        line-height:1.7;color:${INK.plum};white-space:pre-wrap">${escapeHtml(c.message)}</div>
      ${c.threadId ? `<div style="margin:24px 0 8px">${button(`${site.url}/admin/support/${c.threadId}`, "Reply from admin")}</div>` : ""}
      <p style="font-size:13px;color:${INK.muted};line-height:1.7;margin-top:24px">
        ${c.threadId ? "Replying from admin keeps the conversation in one place and sends it in DUV branding. " : ""}
        Replying to this email also works — it goes straight to ${escapeHtml(c.from)}.</p>`,
  });

  return send(resend, {
    to: site.contact.support,
    replyTo: c.from,
    subject: `${c.ticket ? `[${c.ticket}] ` : ""}${c.topic}${c.orderRef ? ` — ${c.orderRef}` : ""} — ${c.name}`,
    html,
  });
}

/* --------------------------------------------------------------- newsletter */

/** Markdown-lite (same rules as the blog) → email-safe HTML. */
function mdToEmail(md: string): string {
  const inline = (parts: Inline[]) =>
    parts
      .map((x) =>
        x.t === "bold"
          ? `<strong style="color:${INK.plum}">${escapeHtml(x.v)}</strong>`
          : x.t === "link"
            ? `<a href="${escapeHtml(x.href?.startsWith("/") ? site.url + x.href : x.href ?? "#")}" style="color:${INK.link};font-weight:700">${escapeHtml(x.v)}</a>`
            : escapeHtml(x.v),
      )
      .join("");
  return parseBody(md)
    .map((b) => {
      if (b.k === "h2") return `<h2 style="font-size:21px;line-height:1.25;color:${INK.plum};margin:26px 0 8px">${inline(b.parts)}</h2>`;
      if (b.k === "h3") return `<h3 style="font-size:17px;color:${INK.plum};margin:20px 0 6px">${inline(b.parts)}</h3>`;
      if (b.k === "ul" || b.k === "ol") {
        const tag = b.k;
        return `<${tag} style="font-size:15px;line-height:1.7;color:${INK.muted};padding-left:22px;margin:12px 0">${b.items
          .map((it) => `<li style="margin:4px 0">${inline(it)}</li>`)
          .join("")}</${tag}>`;
      }
      return "parts" in b ? `<p style="font-size:15.5px;line-height:1.75;color:${INK.muted};margin:14px 0">${inline(b.parts)}</p>` : "";
    })
    .join("");
}

function marketingFooter(unsubUrl: string): string {
  const a = site.privateContact.address;
  return `${escapeHtml(site.legalName)}, ${escapeHtml(a.line1)}, ${escapeHtml(a.city)}, ${escapeHtml(a.state)} ${escapeHtml(a.postalCode)}<br>
    You're getting this because you signed up for ${escapeHtml(site.name)} emails.
    <a href="${unsubUrl}" style="color:${INK.faint};text-decoration:underline">Unsubscribe</a> — one click, no questions.`;
}

const unsubHeaders = (unsubUrl: string) => ({
  "List-Unsubscribe": `<${unsubUrl}>`,
  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
});

export async function sendNewsletterWelcome(o: { to: string; token: string }): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const unsub = `${site.url}/unsubscribe?t=${o.token}`;
  const html = shell({
    eyebrow: "You're in",
    heading: "Welcome to the DUV list",
    footer: marketingFooter(unsub),
    body: `
      <p style="font-size:15.5px;line-height:1.75;color:${INK.muted};margin:16px 0">
        Thanks for joining. Expect new arrivals, restocks, the occasional deal and practical guides —
        a few emails a month at most, never your address sold or shared.</p>
      <div style="margin:22px 0 8px">${button(`${site.url}/shop`, "See what's new")}</div>`,
  });
  return send(resend, { to: o.to, subject: `Welcome to ${site.name}`, html, headers: unsubHeaders(unsub) });
}

export async function sendCampaignEmail(o: {
  to: string;
  token: string;
  subject: string;
  preheader: string;
  body: string;
}): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const unsub = `${site.url}/unsubscribe?t=${o.token}`;
  const html = shell({
    eyebrow: site.name,
    heading: o.subject,
    preheader: o.preheader || undefined,
    footer: marketingFooter(unsub),
    body: mdToEmail(o.body),
  });
  return send(resend, { to: o.to, subject: o.subject, html, headers: unsubHeaders(unsub) });
}

/* ------------------------------------------------------------- account code */

export async function sendLoginCode(o: { to: string; code: string }): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const html = shell({
    footer: `${escapeHtml(site.legalName)} · ${escapeHtml(site.contact.support)}<br>You asked to sign in at duvcollections.com.`,
    eyebrow: "Your account",
    heading: "Your sign-in code",
    body: `
      <p style="font-size:15px;line-height:1.7;color:${INK.muted};margin:16px 0 0">
        Enter this code on ${escapeHtml(site.url.replace("https://", ""))} to see your orders and saved addresses.</p>
      <p style="font-family:ui-monospace,Menlo,monospace;font-size:34px;font-weight:800;letter-spacing:.3em;
        color:${INK.plum};margin:22px 0;padding:18px 0;text-align:center;background:${INK.shell};border-radius:16px">${escapeHtml(o.code)}</p>
      <p style="font-size:13px;line-height:1.7;color:${INK.faint}">
        It works once and expires in 10 minutes. Didn't ask for it? Ignore this email — nobody can sign in without the code.</p>`,
  });
  return send(resend, { to: o.to, subject: `${o.code} is your ${site.name} sign-in code`, html });
}

/* --------------------------------------------------------------- monitoring */

export async function sendAlertEmail(o: { title: string; detail: string; link: string }): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const html = shell({
    eyebrow: "Store alert · urgent",
    heading: o.title,
    internal: true,
    body: `
      <p style="font-size:15px;line-height:1.7;color:${INK.muted};margin:16px 0">${escapeHtml(o.detail)}</p>
      <div style="margin:20px 0">${button(o.link, "Open in admin")}</div>`,
  });
  return send(resend, { to: site.contact.support, subject: `⚠ ${o.title}`, html });
}

export async function sendDailySummary(o: {
  date: string;
  orders: number;
  revenue: number;
  toShip: number;
  alerts: { severity: string; title: string }[];
  support: number;
  reviews: number;
  returns: number;
  soldOut: number;
}): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const row = (label: string, value: string, href: string) =>
    `<tr><td style="padding:9px 0;border-bottom:1px solid ${INK.line};font-size:14px;color:${INK.muted}">${label}</td>
      <td style="padding:9px 0;border-bottom:1px solid ${INK.line};text-align:right;font-size:15px;font-weight:800;color:${INK.plum}">
      <a href="${site.url}${href}" style="color:${INK.plum};text-decoration:none">${value}</a></td></tr>`;
  const alerts = o.alerts.length
    ? `<p style="font-size:13px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:${INK.pink};margin:24px 0 6px">Needs attention</p>
       <ul style="padding-left:18px;margin:0;font-size:14px;line-height:1.7;color:${INK.plum}">${o.alerts
         .slice(0, 8)
         .map((a) => `<li>${a.severity === "urgent" ? "<strong>Urgent:</strong> " : ""}${escapeHtml(a.title)}</li>`)
         .join("")}</ul>`
    : `<p style="font-size:14px;color:${INK.muted};margin:20px 0 0">No open alerts. Everything checked out overnight.</p>`;
  const html = shell({
    eyebrow: `Morning summary · ${o.date}`,
    heading: o.toShip ? `${o.toShip} order${o.toShip === 1 ? "" : "s"} to ship today` : "Nothing waiting to ship",
    internal: true,
    body: `
      <table role="presentation" width="100%" style="border-collapse:collapse;margin-top:16px">
        ${row("Orders in the last 24 hours", `${o.orders} · ${money(o.revenue)}`, "/admin/orders")}
        ${row("Waiting to ship", String(o.toShip), "/admin/shipping")}
        ${row("Support messages needing a reply", String(o.support), "/admin/support")}
        ${row("Reviews to approve", String(o.reviews), "/admin/reviews")}
        ${row("Return requests to review", String(o.returns), "/admin/returns")}
        ${row("Products sold out", String(o.soldOut), "/admin/products")}
      </table>
      ${alerts}
      <div style="margin:24px 0 4px">${button(`${site.url}/admin`, "Open the dashboard")}</div>`,
  });
  return send(resend, { to: site.contact.support, subject: `DUV morning summary — ${o.toShip} to ship, ${o.alerts.length} alert${o.alerts.length === 1 ? "" : "s"}`, html });
}

/* ------------------------------------------------------------------ returns */

const returnFooter = () =>
  `${escapeHtml(site.legalName)} · ${escapeHtml(site.contact.support)}<br>About a return you started at duvcollections.com.`;

export async function sendReturnReceivedEmail(o: {
  to: string;
  orderRef: string;
  returnId: number;
  items: { title: string; qty: number }[];
  reasonLabel: string;
}): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const rows = o.items.map((i) => `<li style="margin:4px 0">${escapeHtml(i.title)} × ${i.qty}</li>`).join("");
  const html = shell({
    eyebrow: `Return R-${o.returnId} · Order ${o.orderRef}`,
    heading: "We've got your return request",
    footer: returnFooter(),
    body: `
      <p style="font-size:15px;line-height:1.7;color:${INK.muted};margin:16px 0 0">
        Thanks for letting us know. We'll review it within one business day and email you a
        prepaid return label — please don't send anything back until it arrives.</p>
      <ul style="font-size:14.5px;line-height:1.6;color:${INK.plum};padding-left:20px;margin:16px 0">${rows}</ul>
      <p style="font-size:13.5px;color:${INK.muted}">Reason: ${escapeHtml(o.reasonLabel)}</p>`,
  });
  return send(resend, { from: site.contact.supportFrom, to: o.to, subject: `Return request received — order ${o.orderRef}`, html });
}

export async function sendReturnApprovedEmail(o: {
  to: string;
  orderRef: string;
  returnId: number;
  labelUrl: string;
  carrier: string;
  tracking: string;
  weCover: boolean;
  labelCost: number;
  note: string;
}): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const html = shell({
    eyebrow: `Return R-${o.returnId} · Order ${o.orderRef}`,
    heading: "Your return is approved — here's your label",
    footer: returnFooter(),
    body: `
      <p style="font-size:15px;line-height:1.7;color:${INK.muted};margin:16px 0 0">
        Print the label, tape it to the parcel over any old labels, and drop it at ${escapeHtml(o.carrier || "the carrier")}.
        No printer? Most ${escapeHtml(o.carrier || "carrier")} counters can print it for you from this email.</p>
      <div style="margin:22px 0 8px">${button(o.labelUrl, "Download return label")}</div>
      <p style="font-size:13.5px;color:${INK.muted};line-height:1.7">Tracking: <strong style="color:${INK.plum}">${escapeHtml(o.tracking)}</strong></p>
      <p style="font-size:14px;color:${INK.muted};line-height:1.7">
        ${
          o.weCover
            ? "The label is on us. Once the parcel reaches us we'll refund you in full, back to the way you paid."
            : `As our returns policy explains, the label cost (${money(o.labelCost)}) is deducted from your refund. We'll refund the rest once the parcel reaches us.`
        }</p>
      ${o.note ? `<p style="font-size:14px;color:${INK.plum};line-height:1.7;background:${INK.shell};padding:14px 16px;border-radius:12px">${escapeHtml(o.note)}</p>` : ""}`,
  });
  return send(resend, { from: site.contact.supportFrom, to: o.to, subject: `Return label for order ${o.orderRef}`, html });
}

export async function sendReturnRejectedEmail(o: { to: string; orderRef: string; returnId: number; note: string }): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const html = shell({
    eyebrow: `Return R-${o.returnId} · Order ${o.orderRef}`,
    heading: "About your return request",
    footer: returnFooter(),
    body: `
      <p style="font-size:15px;line-height:1.7;color:${INK.muted};margin:16px 0 0">We've looked at your request and can't accept this return.</p>
      ${o.note ? `<p style="font-size:14.5px;color:${INK.plum};line-height:1.7;background:${INK.shell};padding:14px 16px;border-radius:12px">${escapeHtml(o.note)}</p>` : ""}
      <p style="font-size:14px;color:${INK.muted};line-height:1.7">If you think we've got this wrong, just reply — a person reads every message.</p>`,
  });
  return send(resend, { from: site.contact.supportFrom, to: o.to, subject: `Your return request — order ${o.orderRef}`, html });
}

/** Tells the shop a return was requested. */
export async function sendReturnNotice(o: { orderRef: string; returnId: number; email: string; reasonLabel: string; details: string; items: { title: string; qty: number }[] }): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const html = shell({
    eyebrow: "Return requested",
    heading: `R-${o.returnId} — order ${o.orderRef}`,
    internal: true,
    body: `
      <p style="font-size:14.5px;color:${INK.plum};line-height:1.7">${escapeHtml(o.email)} · ${escapeHtml(o.reasonLabel)}</p>
      <ul style="font-size:14px;color:${INK.plum}">${o.items.map((i) => `<li>${escapeHtml(i.title)} × ${i.qty}</li>`).join("")}</ul>
      ${o.details ? `<p style="font-size:14px;color:${INK.muted};white-space:pre-wrap">${escapeHtml(o.details)}</p>` : ""}
      <div style="margin:20px 0">${button(`${site.url}/admin/returns/${o.returnId}`, "Review in admin")}</div>`,
  });
  return send(resend, { to: site.contact.support, replyTo: o.email, subject: `Return requested — ${o.orderRef} (${o.reasonLabel})`, html });
}

/* ------------------------------------------------------------ back in stock */

export async function sendBackInStockEmail(o: {
  to: string;
  title: string;
  price: number;
  url: string;
  image: string | null;
}): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const html = shell({
    footer: `${escapeHtml(site.legalName)} · ${escapeHtml(site.contact.support)}<br>You asked to be told when this product was back in stock.`,
    eyebrow: "Back in stock",
    heading: "It's back — grab it before it goes again",
    body: `
      ${o.image ? `<img src="${escapeHtml(o.image)}" width="240" alt="" style="display:block;width:240px;max-width:100%;height:auto;border-radius:16px;margin:18px 0 0;background:${INK.shell}">` : ""}
      <p style="font-size:17px;font-weight:700;line-height:1.4;color:${INK.plum};margin:18px 0 4px">${escapeHtml(o.title)}</p>
      <p style="font-size:15px;color:${INK.muted};margin:0">$${o.price.toFixed(2)}</p>
      <div style="margin:22px 0 8px">${button(o.url, "Shop it now")}</div>
      <p style="font-size:12.5px;line-height:1.7;color:${INK.faint};margin-top:22px">
        You asked us to tell you when this came back. This is the only email we'll send about it.</p>`,
  });
  return send(resend, { to: o.to, subject: `Back in stock: ${o.title}`, html });
}

/* ------------------------------------------------------------------ support */

/** Tells the customer their message arrived, with the ticket number to quote. */
export async function sendSupportAck(o: {
  to: string;
  name: string;
  ticket: string;
  subject: string;
  message: string;
}): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const first = o.name.split(" ")[0] || "there";
  const html = shell({
    footer: `${escapeHtml(site.legalName)} · ${escapeHtml(site.contact.support)}<br>You contacted us through duvcollections.com.`,
    eyebrow: `Support · ${o.ticket}`,
    heading: "We've got your message",
    body: `
      <p style="font-size:15px;line-height:1.7;color:${INK.muted};margin:16px 0 0">
        Hi ${escapeHtml(first)}, thanks for writing in. A real person reads every message and
        replies within one business day — usually much sooner.</p>
      <div style="margin:22px 0;padding:16px 18px;background:${INK.shell};border-radius:14px">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${INK.faint}">
          You wrote</p>
        <div style="font-size:14.5px;line-height:1.7;color:${INK.plum};white-space:pre-wrap">${escapeHtml(o.message.slice(0, 1500))}</div>
      </div>
      <p style="font-size:13.5px;line-height:1.7;color:${INK.muted}">
        Need to add something? Just reply to this email — it joins the same conversation.</p>`,
  });
  return send(resend, {
    from: site.contact.supportFrom,
    to: o.to,
    replyTo: site.contact.support,
    subject: `[${o.ticket}] ${o.subject}`,
    html,
  });
}

/** A reply written in Admin → Support, sent in DUV branding with the history below. */
export async function sendSupportReply(o: {
  to: string;
  name: string;
  ticket: string;
  subject: string;
  reply: string;
  staffName: string;
  history: { direction: "in" | "out"; author: string; body: string; createdAt: string }[];
}): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };
  const first = o.name.split(" ")[0] || "there";
  const earlier = o.history
    .slice(-4)
    .reverse()
    .map(
      (m) => `<div style="border-left:3px solid ${m.direction === "in" ? INK.line : INK.link};padding:2px 0 2px 14px;margin:0 0 14px">
        <p style="margin:0 0 4px;font-size:12px;color:${INK.faint}">${m.direction === "in" ? "You" : escapeHtml(site.name)} · ${escapeHtml(m.createdAt.slice(0, 16).replace("T", " "))} UTC</p>
        <div style="font-size:13.5px;line-height:1.65;color:${INK.muted};white-space:pre-wrap">${escapeHtml(m.body.slice(0, 1200))}</div>
      </div>`,
    )
    .join("");
  const html = shell({
    footer: `${escapeHtml(site.legalName)} · ${escapeHtml(site.contact.support)}<br>A reply to your message to DUV Collections support.`,
    eyebrow: `Support · ${o.ticket}`,
    heading: `Re: ${o.subject}`,
    body: `
      <p style="font-size:15px;line-height:1.7;color:${INK.plum};margin:16px 0 0">Hi ${escapeHtml(first)},</p>
      <div style="font-size:15px;line-height:1.75;color:${INK.plum};white-space:pre-wrap;margin:12px 0 0">${escapeHtml(o.reply)}</div>
      <p style="font-size:15px;line-height:1.7;color:${INK.plum};margin:18px 0 0">— ${escapeHtml(o.staffName)}<br>
        <span style="color:${INK.muted}">${escapeHtml(site.name)}</span></p>
      <p style="font-size:13px;line-height:1.7;color:${INK.muted};margin:22px 0">
        Reply to this email to continue the conversation.</p>
      ${earlier ? `<div style="border-top:1px solid ${INK.line};padding-top:18px">
        <p style="margin:0 0 12px;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${INK.faint}">Earlier in this conversation</p>
        ${earlier}</div>` : ""}`,
  });
  return send(resend, {
    from: site.contact.supportFrom,
    to: o.to,
    replyTo: site.contact.support,
    subject: `Re: [${o.ticket}] ${o.subject}`,
    html,
  });
}

/* ------------------------------------------------------------------ low stock */

export type LowStockEmail = {
  to: string;
  items: { sku: string; title: string; stock: number; lowStockAt: number }[];
  orderRef: string;
};

/**
 * Tells you a sale took something to its low-stock line.
 *
 * Sent once per crossing, not once per order — an alert that fires on every
 * sale while a product sits low is an alert you learn to ignore, which is worse
 * than not having one.
 */
export async function sendLowStockEmail(o: LowStockEmail): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };

  const rows = o.items
    .map(
      (i) => `<tr>
        <td style="padding:8px 14px 8px 0;color:${INK.plum};font-weight:600">${escapeHtml(i.title)}</td>
        <td style="padding:8px 14px 8px 0;color:${INK.faint};font-family:ui-monospace,Menlo,monospace;font-size:13px">${escapeHtml(i.sku)}</td>
        <td style="padding:8px 0;text-align:right;color:${i.stock === 0 ? "#e34948" : INK.plum};font-weight:700">
          ${i.stock === 0 ? "Out of stock" : `${i.stock} left`}
        </td></tr>`,
    )
    .join("");

  const html = shell({
    eyebrow: "Stock alert",
    heading: o.items.length === 1 ? "One product is running low" : `${o.items.length} products are running low`,
    body: `
      <p style="font-size:16px;line-height:1.6;color:${INK.muted}">
        Order <strong style="color:${INK.plum}">${escapeHtml(o.orderRef)}</strong> took these to
        or below their low-stock level.</p>
      <table style="width:100%;border-collapse:collapse;margin:24px 0;font-size:14px">${rows}</table>
      <div style="margin:28px 0">${button(`${site.url}/admin/products`, "Open the product list")}</div>
      <p style="font-size:13px;color:${INK.muted};line-height:1.7">
        You'll get one message per product per time it crosses the line — not one per order —
        so this stays worth reading.</p>`,
  });

  return send(resend, {
    to: o.to,
    subject:
      o.items.length === 1
        ? `Low stock: ${o.items[0].title}`
        : `Low stock: ${o.items.length} products`,
    html,
  });
}

/* --------------------------------------------------------------------- refund */

export type RefundEmail = {
  to: string;
  name: string | null;
  orderRef: string;
  amount: number;
  full: boolean;
  note: string | null;
  /** When given, the email links the updated receipt. */
  sessionId?: string;
};

/**
 * Confirms a refund. Sent because the alternative is a customer watching their
 * bank for days wondering whether you actually did it — which becomes a
 * chargeback far more often than it becomes a polite follow-up.
 */
export async function sendRefundEmail(o: RefundEmail): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };

  const receipt = o.sessionId ? await receiptLink(o.sessionId, Date.now()) : null;
  const html = shell({
    eyebrow: site.name,
    heading: o.full ? "Your refund is on its way" : "A partial refund is on its way",
    body: `
      <p style="font-size:16px;line-height:1.6;color:${INK.muted}">
        ${o.name ? `Hi ${escapeHtml(o.name.split(" ")[0])}, w` : "W"}e've refunded
        <strong style="color:${INK.plum}">${money(o.amount)}</strong> against order
        <strong style="color:${INK.plum}">${escapeHtml(o.orderRef)}</strong>.</p>
      ${o.note ? `<p style="font-size:15px;line-height:1.7;color:${INK.plum};border-left:3px solid ${INK.line};padding-left:16px">${escapeHtml(o.note)}</p>` : ""}
      <p style="font-size:13px;color:${INK.muted};line-height:1.7">
        It goes back the way you paid — card, wallet or pay-later plan. Banks
        usually show it within 5–10 business days (pay-later providers adjust
        your plan sooner) — that wait is theirs, not ours, and there's nothing
        further you need to do.</p>
      ${receipt ? `<div style="margin:20px 0 8px">${ghostButton(receipt, "View updated receipt")}</div>` : ""}
      <p style="font-size:13px;color:${INK.muted};line-height:1.7">
        Questions? Reply to this email or write to
        <a href="mailto:${site.contact.support}" style="color:${INK.link}">${site.contact.support}</a>,
        quoting ${escapeHtml(o.orderRef)}.</p>`,
  });

  return send(resend, {
    to: o.to,
    subject: `Refund confirmed — ${o.orderRef}`,
    html,
  });
}

/* --------------------------------------------------------------------------- send */

async function send(
  resend: Resend,
  msg: { to: string; subject: string; html: string; replyTo?: string; from?: string; headers?: Record<string, string> },
): Promise<SendResult> {
  try {
    const { error } = await resend.emails.send({
      from: `${site.name} <${msg.from ?? site.contact.orders}>`,
      replyTo: msg.replyTo ?? site.contact.support,
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      ...(msg.headers ? { headers: msg.headers } : {}),
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

/** Best-effort tracking URL from the carrier name. */
export function trackingUrl(carrier: string, tracking: string): string | null {
  const t = encodeURIComponent(tracking.trim());
  switch (carrier.toLowerCase()) {
    case "usps": return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${t}`;
    case "ups": return `https://www.ups.com/track?tracknum=${t}`;
    case "fedex": return `https://www.fedex.com/fedextrack/?trknbr=${t}`;
    case "dhl": return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${t}`;
    default: return null;
  }
}

/* ------------------------------------------------------------ abandoned cart */

export type AbandonedCartEmail = {
  to: string;
  name: string | null;
  items: { title: string; qty: number }[];
  recoveryUrl: string;
  /** The 24-hour follow-up. There is never a third. */
  second?: boolean;
};

/**
 * Sent when a checkout is started and not finished.
 *
 * This one is different from every other message in this file, and the
 * difference matters legally as well as ethically: the others are transactional
 * (a person bought something and we are telling them about it), while this is a
 * marketing message to someone who did NOT complete a purchase. Under CAN-SPAM
 * that obliges us to identify the sender with a physical postal address and to
 * offer a way out — so this message carries its own footer rather than the
 * shared one, which says "this is not a mailing list".
 *
 * Stripe gives us the email only when the customer actually typed one before
 * leaving, so this can only ever reach people who handed it over on our
 * checkout page.
 */
export async function sendAbandonedCartEmail(o: AbandonedCartEmail): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };

  const { address } = site.privateContact;
  const rows = o.items
    .map(
      (i) => `<tr>
        <td style="padding:6px 0;color:${INK.muted}">${escapeHtml(i.title)}</td>
        <td style="padding:6px 0;text-align:right;color:${INK.plum};font-weight:600">×${i.qty}</td>
      </tr>`,
    )
    .join("");

  const html = `<!doctype html><html><body style="margin:0;background:${INK.shell};
    font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:${INK.plum}">
    <div style="max-width:560px;margin:0 auto;padding:40px 24px">
      <p style="font-size:11px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:${INK.pink};margin:0">
        ${escapeHtml(site.name)}</p>
      <h1 style="font-size:30px;line-height:1.1;letter-spacing:-.02em;margin:14px 0 0">
        ${o.second ? "Still thinking it over?" : "You left something behind"}</h1>
      <p style="font-size:16px;line-height:1.6;color:${INK.muted}">
        ${o.name ? `Hi ${escapeHtml(o.name.split(" ")[0])}, y` : "Y"}our cart is still here.
        Nothing has been charged, and we've held it for you.</p>
      <table style="width:100%;border-collapse:collapse;margin:24px 0;font-size:14px">${rows}</table>
      <div style="margin:28px 0">${button(o.recoveryUrl, "Finish your order")}</div>
      <p style="font-size:13px;color:${INK.muted};line-height:1.7">
        Stock isn't reserved, so anything low may sell before you get back.
        Questions? Just reply to this email.</p>
      <p style="font-size:11px;color:${INK.faint};margin-top:32px;line-height:1.6">
        ${escapeHtml(site.legalName)}, ${escapeHtml(address.line1)},
        ${escapeHtml(address.city)}, ${escapeHtml(address.state)} ${escapeHtml(address.postalCode)}<br>
        You're receiving this because you entered your email at our checkout and didn't finish.
        ${o.second ? "This is the last reminder we'll send about this cart." : "We'll send at most one more reminder about this cart."}
        To hear nothing further, reply with "unsubscribe" and we'll remove you.</p>
    </div></body></html>`;

  return send(resend, {
    to: o.to,
    subject: o.second ? "Your cart is still waiting" : "You left something in your cart",
    html,
  });
}

/* ------------------------------------------------------------- new order (internal) */

export type NewOrderEmail = {
  to: string;
  orderRef: string;
  sessionId: string;
  customerName: string | null;
  customerEmail: string | null;
  items: { title: string; qty: number }[];
  total: number;
  /** Shipping address, already flattened to lines. Empty if none was collected. */
  addressLines: string[];
};

/**
 * Tells you a sale happened.
 *
 * Written to be *acted on*, not admired: what sold, how many, where it goes,
 * and one button to the order. Deliberately plainer than the customer-facing
 * mail — this is a work order, and decoration between you and the address is
 * friction when you are packing a parcel.
 */
export async function sendNewOrderEmail(o: NewOrderEmail): Promise<SendResult> {
  const resend = await client();
  if (!resend) return { ok: false, error: NOT_CONFIGURED };

  const rows = o.items
    .map(
      (i) => `<tr>
        <td style="padding:8px 14px 8px 0;font-size:14px;color:${INK.plum};font-weight:600;
          line-height:1.4">${escapeHtml(i.title)}</td>
        <td style="padding:8px 0;text-align:right;font-size:15px;color:${INK.plum};
          font-weight:700;white-space:nowrap">× ${i.qty}</td>
      </tr>`,
    )
    .join("");

  // One-line address for the inbox preview, so you can triage without opening.
  const addressSummary = o.addressLines.length
    ? o.addressLines[o.addressLines.length - 2] ?? o.addressLines[0]
    : "no address";

  const address = o.addressLines.length
    ? o.addressLines.map((l) => escapeHtml(l)).join("<br>")
    : '<span style="color:#c0332f">No shipping address on this order</span>';

  const html = shell({
    eyebrow: "New order",
    heading: `${money(o.total)} — ${o.orderRef}`,
    preheader: `${o.customerName ?? "Customer"} · ${o.items.reduce((n, i) => n + i.qty, 0)} item(s) · ${addressSummary}`,
    internal: true,
    body: `
      <p style="font-size:14px;color:${INK.muted};margin:14px 0 0;line-height:1.6">
        ${escapeHtml(o.customerName ?? "Name not given")}${
          o.customerEmail
            ? ` · <a href="mailto:${escapeHtml(o.customerEmail)}" style="color:${INK.link}">${escapeHtml(o.customerEmail)}</a>`
            : ""
        }</p>

      <div style="margin:24px 0;padding:20px;background:${INK.shell};border-radius:14px">
        <p style="font-size:11px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;
          color:${INK.faint};margin:0 0 4px">Pack this</p>
        <table role="presentation" width="100%" style="border-collapse:collapse">${rows}</table>
      </div>

      <div style="margin:0 0 24px;padding:18px 20px;border:1px solid ${INK.line};border-radius:14px">
        <p style="font-size:11px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;
          color:${INK.faint};margin:0 0 8px">Ship to</p>
        <p style="margin:0;font-size:14px;line-height:1.6;color:${INK.plum}">${address}</p>
      </div>

      <div style="margin:0 0 8px">${button(`${site.url}/admin/orders/${o.sessionId}`, "Open this order")}</div>

      <p style="font-size:12.5px;color:${INK.faint};margin:16px 0 0;line-height:1.6">
        Stock has already been adjusted. Buy the shipping label from the order page above.</p>`,
  });

  return send(resend, {
    to: o.to,
    // Reply goes to the customer, not to ourselves — so hitting reply on a
    // notification actually reaches the person who ordered.
    replyTo: o.customerEmail ?? site.contact.support,
    subject: `New order ${o.orderRef} — ${money(o.total)}`,
    html,
  });
}
