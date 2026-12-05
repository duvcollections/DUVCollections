"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AddToCart } from "@/components/AddToCart";
import { hasWebGL, prefersReducedMotion } from "./three-utils";

const ShowcaseScene = dynamic(() => import("./ShowcaseScene"), { ssr: false });

export type ShowcaseItem = {
  sku: string;
  slug: string;
  title: string;
  price: string;
  label: string;
  points: string[];
  front: string;
  back?: string;
};

const EDGES = ["#6246FF", "#FF4F6E", "#38D2FF", "#FFC34D"];

/**
 * "Turn it over": pick a product, then drag its card to see the front and the
 * back photograph. Falls back to a plain photo where 3D can't or shouldn't run.
 */
export function Showcase({ items }: { items: ShowcaseItem[] }) {
  const [i, setI] = useState(0);
  const [is3d, setIs3d] = useState(false);
  const [idle, setIdle] = useState(true);
  const [visible, setVisible] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion() || !hasWebGL()) return;
    const id = requestAnimationFrame(() => setIs3d(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const item = items[i];
  if (!item) return null;

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
      <div
        ref={stage}
        className="relative aspect-square w-full touch-pan-y select-none overflow-hidden rounded-[32px] bg-gradient-to-b from-ink-2 to-ink ring-1 ring-white/10"
        onPointerDown={() => setIdle(false)}
      >
        <div className="aura left-[10%] top-[15%] h-48 w-48 bg-iris/40" aria-hidden="true" />
        <div className="aura bottom-[10%] right-[8%] h-40 w-40 bg-flame/30" aria-hidden="true" />

        {is3d && visible ? (
          <ShowcaseScene
            key={item.sku}
            front={item.front}
            back={item.back}
            edge={EDGES[i % EDGES.length]}
            idle={idle}
            active={visible}
          />
        ) : (
          <div className="absolute inset-[14%] overflow-hidden rounded-3xl bg-white p-4">
            <div className="relative h-full w-full">
              <Image src={item.front} alt={item.title} fill sizes="480px" className="object-contain" />
            </div>
          </div>
        )}

        {is3d && (
          <p className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-4 py-2 text-[12.5px] font-semibold text-white/85 backdrop-blur">
            {idle ? "Drag to turn it over ↻" : "Front and back are both real photos"}
          </p>
        )}
      </div>

      <div>
        <div role="tablist" aria-label="Choose a product" className="flex flex-wrap gap-2">
          {items.map((it, n) => (
            <button
              key={it.sku}
              role="tab"
              aria-selected={n === i}
              onClick={() => {
                setI(n);
                setIdle(true);
              }}
              className={`rounded-full px-4 py-2 text-[13px] font-bold transition-colors ${
                n === i ? "bg-lime text-ink" : "bg-white/8 text-white/75 ring-1 ring-white/15 hover:text-white"
              }`}
            >
              {it.label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={item.sku}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35, ease: [0.2, 0.7, 0.3, 1] }}
            className="mt-8"
          >
            <h3 className="font-display text-[clamp(1.6rem,3vw,2.25rem)] font-extrabold leading-tight tracking-[-0.03em] text-white">
              {item.title}
            </h3>
            <p className="mt-3 font-display text-3xl font-extrabold text-lime tabular-nums">{item.price}</p>
            {item.points.length > 0 && (
              <ul className="mt-6 space-y-2.5">
                {item.points.slice(0, 3).map((pt) => (
                  <li key={pt} className="flex gap-3 text-[15px] leading-relaxed text-on-ink">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-flame" aria-hidden="true" />
                    {pt}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <AddToCart sku={item.sku} className="btn btn-lime" />
              <Link href={`/product/${item.slug}`} className="btn btn-ghost-ink">
                See details
              </Link>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
