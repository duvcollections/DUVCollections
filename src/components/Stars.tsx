/** Read-only star rating. The number is always written out for screen readers. */
export function Stars({ value, size = 16, className = "" }: { value: number; size?: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  const row = (cls: string) => (
    <span className={`flex ${cls}`} aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} className="shrink-0">
          <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z" fill="currentColor" />
        </svg>
      ))}
    </span>
  );
  return (
    <span className={`relative inline-block align-middle ${className}`}>
      <span className="sr-only">{value.toFixed(1)} out of 5 stars</span>
      {row("text-ink/12")}
      <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${pct}%` }}>
        {row("text-gold")}
      </span>
    </span>
  );
}
