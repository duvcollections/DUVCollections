"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { hasWebGL, prefersReducedMotion } from "./three-utils";
import type { HeroPhoto } from "./HeroScene";

/**
 * three.js is ~600 KB. Loading it lazily, client-side only, means the hero
 * text and buttons are on screen — and clickable — before a byte of it
 * arrives. The static card fan below is what renders on the server and what
 * the visitor sees until the scene is ready (or forever, if it can't run).
 */
const HeroScene = dynamic(() => import("./HeroScene"), { ssr: false });

export function HeroStage({ photos, alts }: { photos: HeroPhoto[]; alts: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Reduced motion, or no WebGL: the static fan is the finished design,
    // not a degraded one.
    if (prefersReducedMotion() || !hasWebGL()) return;
    const id = requestAnimationFrame(() => setMode("3d"));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Fade the scene in once it has had a moment to draw its first frames.
  useEffect(() => {
    if (mode !== "3d") return;
    const t = window.setTimeout(() => setReady(true), 350);
    return () => window.clearTimeout(t);
  }, [mode]);

  return (
    <div ref={ref} className="relative h-full w-full">
      {/* Static composition: server render, reduced motion, and no-WebGL. */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${
          mode === "3d" && ready ? "opacity-0" : "opacity-100"
        }`}
        aria-hidden={mode === "3d" && ready}
      >
        <div className="relative mx-auto h-full max-w-[560px]">
          {photos.slice(0, 3).map((p, i) => (
            <div
              key={p.front}
              className="absolute overflow-hidden rounded-[22px] bg-white p-3 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.7)] ring-4"
              style={{
                width: i === 1 ? "44%" : "38%",
                aspectRatio: "4 / 5",
                left: ["4%", "30%", "58%"][i],
                top: ["14%", "24%", "8%"][i],
                transform: `rotate(${[-8, 3, 9][i]}deg)`,
                zIndex: i === 1 ? 2 : 1,
                ["--tw-ring-color" as string]: ["#6246FF", "#FF4F6E", "#38D2FF"][i],
              }}
            >
              <div className="relative h-full w-full">
                <Image
                  src={p.front}
                  alt={alts[i] ?? ""}
                  fill
                  sizes="260px"
                  className="object-contain"
                  priority={i === 1}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {mode === "3d" && (
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}
        >
          <HeroScene photos={photos} active={visible} />
        </div>
      )}
    </div>
  );
}
