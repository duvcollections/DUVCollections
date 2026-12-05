import { Mark } from "@/components/Mark";

/**
 * The banner at the top of every inner page: a dark shop-window strip with a
 * soft spotlight, matching the homepage hero so moving between pages feels
 * like moving between rooms of the same store.
 *
 * `accent` is an optional last phrase of the title, set in the spectrum
 * gradient — one per page at most.
 */
export function PageHeader({
  eyebrow,
  title,
  accent,
  lede,
  children,
  compact = false,
}: {
  eyebrow?: string;
  title: string;
  accent?: string;
  lede?: string;
  children?: React.ReactNode;
  /** Shorter banner, for utility pages like the cart or order lookup. */
  compact?: boolean;
}) {
  return (
    <div className="relative isolate overflow-hidden bg-ink text-white">
      <div
        className="absolute inset-0 bg-[radial-gradient(ellipse_45%_70%_at_78%_0%,rgba(255,255,255,0.12),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="aura -left-24 -top-24 h-80 w-80 bg-iris/35" aria-hidden="true" />
      <div className="aura -bottom-32 right-[12%] h-72 w-72 bg-flame/25" aria-hidden="true" />
      <Mark
        className="pointer-events-none absolute -right-10 top-1/2 hidden h-[340px] w-[340px] -translate-y-1/2 rotate-[14deg] opacity-[0.09] md:block"
        mono="#ffffff"
      />

      <div
        className={`relative mx-auto max-w-7xl px-4 sm:px-6 ${
          compact ? "py-12 sm:py-14" : "py-16 sm:py-20"
        }`}
      >
        {eyebrow && (
          <p className="inline-flex items-center gap-2 rounded-full bg-white/8 px-3 py-1 text-[11.5px] font-bold uppercase tracking-[0.18em] text-lime ring-1 ring-white/12">
            {eyebrow}
          </p>
        )}
        <h1
          className={`mt-5 max-w-[18ch] text-balance font-display font-extrabold leading-[0.98] tracking-[-0.04em] ${
            compact ? "text-[clamp(2.2rem,5vw,3.5rem)]" : "text-[clamp(2.5rem,6.5vw,4.75rem)]"
          }`}
        >
          {title}
          {accent && (
            <>
              {" "}
              <span className="text-spectrum">{accent}</span>
            </>
          )}
        </h1>
        {lede && (
          <p className="mt-5 max-w-[62ch] text-[16.5px] leading-relaxed text-on-ink sm:text-[17.5px]">{lede}</p>
        )}
        {children}
      </div>
    </div>
  );
}
