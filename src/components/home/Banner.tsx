import Link from "next/link";
import { Reveal } from "@/components/Reveal";
import type { Section } from "@/lib/home-config";

type BannerSection = Extract<Section, { type: "banner" }>;

const THEMES: Record<BannerSection["theme"], { bg: string; text: string; sub: string; eyebrow: string; btn: string }> = {
  flame: { bg: "bg-flame", text: "text-white", sub: "text-white/85", eyebrow: "text-white/80", btn: "btn btn-ink" },
  iris: { bg: "bg-iris", text: "text-white", sub: "text-white/85", eyebrow: "text-lime", btn: "btn btn-lime" },
  ink: { bg: "bg-ink", text: "text-white", sub: "text-on-ink", eyebrow: "text-lime", btn: "btn btn-lime" },
  lime: { bg: "bg-lime", text: "text-ink", sub: "text-ink/75", eyebrow: "text-flame-ink", btn: "btn btn-ink" },
};

/** A promo banner added in Admin → Homepage: image, headline, button, optional schedule. */
export function Banner({ s }: { s: BannerSection }) {
  const t = THEMES[s.theme] ?? THEMES.ink;
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <Reveal>
        <div className={`relative grid overflow-hidden rounded-[32px] ${t.bg} ${s.image ? "md:grid-cols-2" : ""}`}>
          <div className="relative z-10 flex flex-col justify-center p-8 sm:p-12">
            {s.eyebrow && (
              <p className={`text-[12px] font-bold uppercase tracking-[0.2em] ${t.eyebrow}`}>{s.eyebrow}</p>
            )}
            <h2 className={`mt-3 font-display text-[clamp(2rem,4.5vw,3.4rem)] font-extrabold leading-[0.98] tracking-[-0.04em] ${t.text}`}>
              {s.title}
            </h2>
            {s.body && <p className={`mt-4 max-w-[46ch] text-[16px] leading-relaxed ${t.sub}`}>{s.body}</p>}
            {s.ctaLabel && s.ctaHref && (
              <Link href={s.ctaHref} className={`${t.btn} mt-7 self-start`}>
                {s.ctaLabel} <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
          {s.image && (
            <div className="relative min-h-[260px]">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin-uploaded media, already resized */}
              <img src={s.image} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
            </div>
          )}
        </div>
      </Reveal>
    </section>
  );
}
