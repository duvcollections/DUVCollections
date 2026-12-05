"use client";

import { useState } from "react";

export function ReviewForm({ t, sku, title, defaultName }: { t: string; sku: string; title: string; defaultName: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!rating) return setErr("Choose a star rating first.");
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ t, sku, rating, title: f.get("title"), body: f.get("body"), name: f.get("name") }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Couldn't send your review.");
      setDone(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-[24px] bg-lime p-6">
        <p className="font-display text-xl font-extrabold">Thank you!</p>
        <p className="mt-1 text-[14.5px] text-ink/80">Your review of {title} will appear once we&rsquo;ve had a look — usually within a day.</p>
      </div>
    );
  }

  const field = "w-full rounded-[16px] border-0 bg-mist px-4 py-3 text-[15px] ring-1 ring-ink/8 focus:bg-white focus:ring-2 focus:ring-iris focus:outline-none";
  return (
    <form onSubmit={submit} className="space-y-4 rounded-[24px] bg-white p-6 ring-1 ring-ink/8">
      <p className="font-display text-[19px] font-extrabold leading-snug">{title}</p>
      <fieldset>
        <legend className="text-[13px] font-bold text-duv-muted">Your rating</legend>
        <div className="mt-1 flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer" onMouseEnter={() => setHover(n)}>
              <input type="radio" name="rating" value={n} className="sr-only" onChange={() => setRating(n)} checked={rating === n} />
              <span className="sr-only">{n} star{n > 1 ? "s" : ""}</span>
              <svg viewBox="0 0 24 24" aria-hidden className={`h-9 w-9 ${(hover || rating) >= n ? "fill-gold" : "fill-mist"} transition-colors`}>
                <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z" stroke="#0f0d1f" strokeOpacity=".25" />
              </svg>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="text-[13px] font-bold text-duv-muted">Headline (optional)</span>
        <input name="title" maxLength={100} className={`${field} mt-1`} placeholder="Sums it up in a few words" />
      </label>
      <label className="block">
        <span className="text-[13px] font-bold text-duv-muted">Your review</span>
        <textarea name="body" required minLength={10} maxLength={3000} rows={4} className={`${field} mt-1`} placeholder="How did it look, fit, press or wear?" />
      </label>
      <label className="block">
        <span className="text-[13px] font-bold text-duv-muted">Name to show</span>
        <input name="name" defaultValue={defaultName} maxLength={60} className={`${field} mt-1`} />
        <span className="mt-1 block text-[12px] text-duv-faint-ink">We only show your first name and last initial.</span>
      </label>
      {err && <p role="alert" className="text-[13.5px] font-semibold text-flame-ink">{err}</p>}
      <button type="submit" disabled={busy} className="btn btn-ink disabled:opacity-50">{busy ? "Sending…" : "Submit review"}</button>
    </form>
  );
}
