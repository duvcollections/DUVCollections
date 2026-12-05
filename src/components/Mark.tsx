import { useId } from "react";

/**
 * The DUV Collections mark (2026).
 *
 * A shopping bag whose body is a bold "D", with a lime sparkle on the corner —
 * "a store" first, "something shiny inside" second. The gradient runs iris to
 * flame, the same two accents the site uses for its primary actions.
 *
 * `useId` keeps the gradient id unique, so the header and footer can both
 * render a mark without one stealing the other's fill.
 */
export function Mark({
  className = "",
  mono,
}: {
  className?: string;
  /** One-colour version, e.g. "#fff" on a dark photo or "currentColor". */
  mono?: string;
}) {
  const id = useId().replace(/:/g, "");
  const fill = mono ?? `url(#duv-g-${id})`;
  const handle = mono ?? "#6246FF";
  const spark = mono ?? "#D4FF4A";

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      {!mono && (
        <defs>
          <linearGradient id={`duv-g-${id}`} x1="8" y1="20" x2="56" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#6246FF" />
            <stop offset="0.55" stopColor="#B43FD6" />
            <stop offset="1" stopColor="#FF4F6E" />
          </linearGradient>
        </defs>
      )}
      {/* handle */}
      <path
        d="M21 23v-4.5a11 11 0 0 1 22 0V23"
        fill="none"
        stroke={handle}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      {/* bag body with a D knocked out of it */}
      <path
        fillRule="evenodd"
        fill={fill}
        d="M16 21h32a6 6 0 0 1 6 6l-1.6 24.4A8 8 0 0 1 44.4 59H19.6a8 8 0 0 1-8-7.6L10 27a6 6 0 0 1 6-6Z
           M24 30v20h7.5a10 10 0 0 0 0-20Z
           M29.5 35.5v9h2a4.5 4.5 0 0 0 0-9Z"
      />
      {/* sparkle */}
      <path
        fill={spark}
        d="M53 4c.9 4.6 2.4 6.1 7 7-4.6.9-6.1 2.4-7 7-.9-4.6-2.4-6.1-7-7 4.6-.9 6.1-2.4 7-7Z"
      />
    </svg>
  );
}

/**
 * Mark + wordmark. "duv" set heavy and lowercase reads friendlier than shouty
 * caps; "collections" underneath carries the store name in full.
 */
export function Logo({
  className = "",
  reversed = false,
}: {
  className?: string;
  reversed?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Mark className="h-9 w-9 shrink-0" />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-[24px] font-extrabold tracking-[-0.045em] ${
            reversed ? "text-white" : "text-ink"
          }`}
        >
          duv<span className="text-flame">.</span>
        </span>
        <span
          className={`-mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.28em] ${
            reversed ? "text-on-ink" : "text-duv-muted"
          }`}
        >
          collections
        </span>
      </span>
    </span>
  );
}
