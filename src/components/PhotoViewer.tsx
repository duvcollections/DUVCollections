"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { hasWebGL, prefersReducedMotion } from "@/components/home/three-utils";

const TurnScene = dynamic(() => import("@/components/home/ShowcaseScene"), { ssr: false });

/**
 * The photo viewer on a product page: one large image plus a thumbnail strip.
 *
 * Only rendered when there is at least one real photograph. A product with no
 * photos keeps the illustrated `ProductImage` fallback instead, so the "no
 * photography yet" path stays exactly as it was.
 *
 * ---------------------------------------------------------------------------
 * Why this file is named PhotoViewer and not ProductGallery
 * ---------------------------------------------------------------------------
 * The original `ProductGallery.tsx` was fixed, committed (990f12f), pushed to
 * origin/main, and built by Cloudflare — and the deployed Worker kept serving
 * the OLD compiled component anyway. Verified repeatedly on cache-busted URLs:
 * five stacked <Image> elements with `loading="lazy"`, which only the previous
 * implementation emits. A retried deployment did not change it either.
 *
 * The root cause was never identified. What is certain is that a module path
 * which has never been compiled cannot be served from a stale artifact of
 * itself, so renaming sidesteps the problem instead of fighting it. If the
 * real cause is ever found, this can move back — the component is unchanged.
 *
 * ---------------------------------------------------------------------------
 * Deliberate choices
 * ---------------------------------------------------------------------------
 *
 * 1. **A single photo renders no thumbnail strip.** A row of one thumbnail is
 *    visual noise that tells the customer nothing.
 *
 * 2. **Thumbnails are real buttons in a real list.** Keyboard users tab to
 *    them and press Enter; screen readers announce "image 2 of 5". Divs with
 *    click handlers would look identical and be unusable without a mouse.
 *
 * 3. **One image, swapped on click — NOT a stack of hidden copies.** The first
 *    version mounted every image and hid the inactive ones with `opacity: 0`,
 *    reasoning that the browser cache would make revisiting a photo instant.
 *    On the live site every image after the first rendered 0x0: a lazy image
 *    only fetches once it intersects the viewport, and an absolutely
 *    positioned copy at zero opacity never does. The optimisation defeated the
 *    feature it was meant to speed up. Keying on `src` swaps the element, and
 *    the browser cache still serves an already-viewed photo instantly — so the
 *    intended benefit survives without the stack that broke it.
 *
 * 4. **Nothing here is lazy.** The main photo is above the fold and the
 *    thumbnails sit directly beneath it, so deferring either bought nothing
 *    and, on the live site, left them permanently blank.
  *
 * 5. **The 3D view uses the same photos, nothing invented.** "View in 3D"
 *    mounts the current photo on the front of a card and the next one on the
 *    back. three.js is only downloaded when someone presses the button.
 *
 * 6. **Hover zoom is mouse-only.** On touch, a finger on the photo is trying
 *    to scroll the page, not inspect a clasp.
 */
export function PhotoViewer({
  images,
  title,
}: {
  images: string[];
  title: string;
}) {
  const [active, setActive] = useState(0);
  const [mode, setMode] = useState<"photo" | "3d">("photo");
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  // Decided after hydration: the server can't know, and guessing differently
  // on each side would make React throw the markup away.
  const [can3d, setCan3d] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setCan3d(hasWebGL() && !prefersReducedMotion()));
    return () => cancelAnimationFrame(id);
  }, []);

  // Defensive: an out-of-range index would render a blank frame. This can only
  // happen if the product is edited to have fewer photos while a page is open.
  const current = Math.min(active, images.length - 1);
  const go = (d: number) => setActive((current + d + images.length) % images.length);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  }

  return (
    <div>
      <div
        className={`group relative aspect-square overflow-hidden rounded-[32px] ring-1 transition-colors ${
          mode === "3d" ? "bg-gradient-to-b from-ink-2 to-ink ring-white/10" : "bg-white ring-ink/8"
        }`}
      >
        {mode === "3d" ? (
          <>
            <TurnScene
              front={images[current]}
              back={images[(current + 1) % images.length]}
              edge="#6246FF"
              idle
              active
            />
            <p className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-4 py-2 text-[12.5px] font-semibold text-white/85 backdrop-blur">
              Drag to turn it over ↻
            </p>
          </>
        ) : (
          <div
            className="absolute inset-0 cursor-zoom-in"
            onPointerMove={onMove}
            onPointerLeave={() => setZoom(null)}
          >
            <Image
              key={images[current]}
              src={images[current]}
              alt={images.length > 1 ? `${title} — photo ${current + 1} of ${images.length}` : title}
              fill
              sizes="(max-width: 1024px) 100vw, 640px"
              className="object-contain p-6 transition-transform duration-200 ease-out"
              style={zoom ? { transform: "scale(1.9)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
              priority
            />
          </div>
        )}

        {/* controls */}
        <div className="absolute left-4 top-4 flex gap-2">
          {can3d && (
            <button
              type="button"
              onClick={() => setMode((m) => (m === "3d" ? "photo" : "3d"))}
              aria-pressed={mode === "3d"}
              className={`rounded-full px-4 py-2 text-[12.5px] font-bold shadow-sm transition-colors ${
                mode === "3d" ? "bg-lime text-ink" : "bg-ink text-white hover:bg-iris"
              }`}
            >
              {mode === "3d" ? "Back to photos" : "View in 3D"}
            </button>
          )}
        </div>
        {images.length > 1 && (
          <span className="absolute right-4 top-4 rounded-full bg-ink/80 px-3 py-1.5 text-[12px] font-bold tabular-nums text-white">
            {current + 1} / {images.length}
          </span>
        )}

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-[var(--shadow-card)] ring-1 ring-ink/10 transition hover:scale-105 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-[var(--shadow-card)] ring-1 ring-ink/10 transition hover:scale-105 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              →
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <ul className="mt-4 flex flex-wrap gap-2.5" role="list">
          {images.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show photo ${i + 1} of ${images.length}`}
                aria-current={i === current ? "true" : undefined}
                className={`relative block h-[72px] w-[72px] overflow-hidden rounded-2xl bg-white ring-2 transition ${
                  i === current ? "ring-iris" : "ring-ink/8 hover:ring-ink/25"
                }`}
              >
                <Image src={src} alt="" fill sizes="72px" className="object-contain p-1.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
