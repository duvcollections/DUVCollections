"use client";

import { useEffect, useRef, useState } from "react";
import { CONTACT_TOPICS } from "@/lib/contact-topics";
import { site } from "@/lib/site";

const field =
  "w-full rounded-[18px] border-0 bg-mist px-4 py-3.5 text-[15px] text-ink ring-1 ring-ink/8 placeholder:text-duv-faint-ink focus:bg-white focus:ring-2 focus:ring-iris focus:outline-none";

export function ContactForm() {
  // Stamped once on mount. The endpoint compares it against arrival time —
  // a form "filled in" in under three seconds was filled in by a script.
  // Read in an effect rather than during render: the clock is impure, and a
  // render-time read would differ between the server pass and hydration.
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  /**
   * Prefilled from `?ref=&topic=`, so the "something's wrong" button on the
   * order confirmation arrives with the reference already in the field.
   *
   * Read through a lazy useState initialiser rather than an effect: an effect
   * that calls setState immediately causes a second render pass for no reason,
   * and this value never changes after mount. `useSearchParams` would be the
   * idiomatic hook, but it bails the whole subtree to client-side rendering
   * unless wrapped in Suspense — which would cost this page its prerendered
   * HTML. The initialiser runs on the client only; the server pass sees "" and
   * hydration replaces it, which is correct because the server has no URL
   * query string to read.
   */
  const readQuery = (key: string): string => {
    if (typeof window === "undefined") return "";
    try {
      return new URLSearchParams(window.location.search).get(key) ?? "";
    } catch {
      return "";
    }
  };

  const [orderRef, setOrderRef] = useState(() =>
    readQuery("ref").toUpperCase().slice(0, 40),
  );
  const [topic, setTopic] = useState<string>(() => {
    const t = readQuery("topic");
    return (CONTACT_TOPICS as readonly string[]).includes(t) ? t : CONTACT_TOPICS[0];
  });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const data = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          email: data.get("email"),
          orderRef: data.get("orderRef"),
          message: data.get("message"),
          website: data.get("website"), // honeypot
          topic,
          startedAt: startedAt.current,
        }),
      });
      const d = (await res.json()) as { ok?: boolean; error?: string; ticket?: string };
      if (!res.ok || !d.ok) setError(d.error ?? `Couldn't send (${res.status}).`);
      else {
        setTicket(d.ticket ?? null);
        setSent(true);
      }
    } catch {
      setError("We couldn't reach the server. Check your connection, or email us directly.");
    }
    setBusy(false);
  }

  if (sent) {
    return (
      <div className="rounded-[28px] bg-lime p-7 text-ink">
        <h2 className="font-display text-[26px] font-extrabold tracking-[-0.03em] text-ink">
          Message sent
        </h2>
        {ticket && (
          <p className="mt-2 text-[14.5px] font-bold text-ink">
            Your ticket number is <span className="font-mono">{ticket}</span> — we&rsquo;ve emailed you a copy.
          </p>
        )}
        <p className="mt-2 text-[14.5px] leading-relaxed text-ink/85">
          It landed in the inbox a person actually reads. We reply{" "}
          {site.contact.responseTime} — check your spam folder if you don&rsquo;t hear back,
          because that&rsquo;s where replies occasionally end up.
        </p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-5 text-[14px] font-bold text-iris underline decoration-2 underline-offset-4 hover:text-flame-ink"
        >
          Send another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-[28px] bg-white p-6 ring-1 ring-ink/8 sm:p-8">
      <h2 className="font-display text-[26px] font-extrabold tracking-[-0.03em] text-ink">
        Send us a message
      </h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-duv-muted">
        Goes straight to {site.contact.support}. No account, no ticket number.
      </p>

      <div className="mt-6 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-bold text-duv-plum">
            What&rsquo;s this about?
          </span>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className={field}
            name="topicSelect"
          >
            {CONTACT_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-duv-plum">Your name</span>
            <input name="name" required maxLength={100} autoComplete="name" className={field} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-duv-plum">Email</span>
            <input
              name="email"
              type="email"
              required
              maxLength={200}
              autoComplete="email"
              placeholder="you@example.com"
              className={field}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-bold text-duv-plum">
            Order reference <span className="font-normal text-duv-faint-ink">(optional)</span>
          </span>
          <input
            name="orderRef"
            maxLength={40}
            placeholder="A1B2C3D4E5F6"
            value={orderRef}
            onChange={(e) => setOrderRef(e.target.value.toUpperCase())}
            className={`${field} font-mono uppercase`}
          />
          <span className="mt-1.5 block text-[12.5px] text-duv-faint-ink">
            Including it gets you a real answer in one reply instead of three.
          </span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-bold text-duv-plum">Message</span>
          <textarea
            name="message"
            required
            rows={6}
            minLength={10}
            maxLength={4000}
            className={`${field} resize-y`}
            placeholder="For a damaged item, tell us what arrived and we'll ask for photos of the box and contents — that's what a carrier claim needs."
          />
        </label>

        {/* Honeypot. Hidden from people, tempting to bots. Not display:none —
            some bots skip those — and taken out of the tab order and the
            accessibility tree so it never reaches a real customer. */}
        <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
          <label>
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-2xl bg-duv-red/8 px-5 py-4 text-[14px] leading-relaxed text-duv-red"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="btn btn-flame mt-6 w-full sm:w-auto"
      >
        {busy ? "Sending…" : "Send message"}
      </button>

      <p className="mt-4 text-[12.5px] leading-relaxed text-duv-faint-ink">
        We use what you write here to answer you and nothing else. See our{" "}
        <a className="underline underline-offset-2" href="/policies/privacy">
          privacy policy
        </a>
        .
      </p>
    </form>
  );
}
