/** Shared by the blog index and post pages. */

export function niceDate(utc: string | null): string {
  if (!utc) return "";
  return new Date(utc.replace(" ", "T") + "Z").toLocaleDateString("en-US", {
    dateStyle: "long",
    timeZone: "America/Chicago",
  });
}

export function Cover({ src, title, className = "" }: { src: string | null; title: string; className?: string }) {
  if (!src) {
    return (
      <div aria-hidden className={`relative bg-ink ${className}`}>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_30%_20%,rgba(98,70,255,0.55),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_60%_at_80%_90%,rgba(255,79,110,0.45),transparent_70%)]" />
        <p className="absolute bottom-5 left-5 right-5 font-display text-[22px] font-extrabold leading-tight tracking-tight text-white/90">{title}</p>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" className={`w-full bg-mist object-cover ${className}`} />
  );
}
