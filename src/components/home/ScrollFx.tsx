"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";

/**
 * Scroll-linked effects for the homepage.
 *
 * Every one of these renders its content fully and statically on the server,
 * and every one turns itself off for visitors who prefer reduced motion. The
 * motion is decoration on top of a page that already works.
 */

/* ------------------------------------------------------------- rail */

/**
 * A horizontal rail that is driven by vertical scrolling on large screens: the
 * section pins, and scrolling down slides the cards sideways. On phones and
 * tablets — and for reduced motion — it is an ordinary swipeable row, because
 * hijacking a thumb's scroll direction is a good way to lose a shopper.
 */
export function ScrollRail({ children, header }: { children: React.ReactNode; header: React.ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [distance, setDistance] = useState(0);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    const measure = () => {
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      const t = track.current;
      if (!t || !wide || reduce) {
        setPinned(false);
        setDistance(0);
        return;
      }
      const d = Math.max(0, t.scrollWidth - window.innerWidth + 48);
      setDistance(d);
      setPinned(d > 0);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [reduce]);

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  const x = useTransform(smooth, [0, 1], [0, -distance]);

  return (
    <section
      ref={section}
      className="relative"
      style={pinned ? { height: `calc(100vh + ${distance}px)` } : undefined}
    >
      <div className={pinned ? "sticky top-0 flex h-screen flex-col justify-center overflow-hidden" : ""}>
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">{header}</div>
        {pinned ? (
          <motion.div ref={track} style={{ x }} className="mt-10 flex w-max gap-5 pl-[max(1rem,calc((100vw-80rem)/2+1.5rem))] pr-6">
            {children}
          </motion.div>
        ) : (
          <div
            ref={track}
            className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-6 sm:px-6 [scrollbar-width:none] lg:pl-[max(1.5rem,calc((100vw-80rem)/2+1.5rem))]"
          >
            {children}
          </div>
        )}
        {pinned && <RailProgress progress={smooth} />}
      </div>
    </section>
  );
}

function RailProgress({ progress }: { progress: MotionValue<number> }) {
  return (
    <div className="mx-auto mt-10 w-full max-w-7xl px-6" aria-hidden="true">
      <div className="h-1 w-full overflow-hidden rounded-full bg-ink/10">
        <motion.div className="h-full origin-left rounded-full bg-gradient-to-r from-iris via-flame to-gold" style={{ scaleX: progress }} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- word reveal */

/**
 * Text whose words light up one by one as the paragraph scrolls through the
 * viewport. Screen readers get the sentence as one plain string.
 */
export function WordReveal({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = text.split(" ");

  if (reduce) return <p ref={ref} className={className}>{text}</p>;

  return (
    <p ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((w, i) => (
          <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
            {w}
          </Word>
        ))}
      </span>
    </p>
  );
}

function Word({
  children,
  progress,
  range,
}: {
  children: string;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  return (
    <motion.span style={{ opacity }} className="inline-block whitespace-pre">
      {children}{" "}
    </motion.span>
  );
}

/* ------------------------------------------------------------- parallax */

/** Moves its children vertically at a different speed from the page. */
export function Parallax({
  children,
  speed = 0.2,
  className = "",
}: {
  children: React.ReactNode;
  /** Fraction of the scroll distance to travel. Negative moves the other way. */
  speed?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [`${speed * 100}px`, `${-speed * 100}px`]);
  return (
    <motion.div ref={ref} style={reduce ? undefined : { y }} className={className}>
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------- scaling panel */

/** A panel that grows from slightly inset to full size as it scrolls in. */
export function GrowIn({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.35"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.9, 1]);
  const radius = useTransform(scrollYProgress, [0, 1], [56, 32]);
  return (
    <motion.div ref={ref} style={reduce ? undefined : { scale, borderRadius: radius }} className={className}>
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------- step progress */

/** A vertical line that fills as its container scrolls past. */
export function ProgressLine({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.75", "end 0.5"] });
  return (
    <div ref={ref} className={`absolute inset-y-0 w-[3px] overflow-hidden rounded-full bg-white/10 ${className}`} aria-hidden="true">
      <motion.div
        className="h-full w-full origin-top rounded-full bg-gradient-to-b from-lime via-sky to-iris"
        style={{ scaleY: reduce ? 1 : scrollYProgress }}
      />
    </div>
  );
}
