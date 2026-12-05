import Link from "next/link";

export type Crumb = { href?: string; label: string };

export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-8">
      <ol className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-duv-muted">
        {trail.map((c, i) => (
          <li key={c.label} className="flex min-w-0 items-center gap-1.5">
            {c.href ? (
              <Link href={c.href} className="rounded-full px-1 transition-colors hover:text-iris">
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="max-w-[40ch] truncate font-semibold text-ink">
                {c.label}
              </span>
            )}
            {i < trail.length - 1 && (
              <span aria-hidden="true" className="text-duv-faint">
                ›
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
