import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { publishedPosts, readingMinutes } from "@/lib/blog";
import { site } from "@/lib/site";
import { Cover, niceDate } from "@/components/BlogBits";

export const metadata: Metadata = {
  title: "Blog — guides and tips",
  description: "Practical guides from DUV Collections: DTF and heat transfer printing, jewelry care, style and more.",
  alternates: { canonical: "/blog" },
};

export default async function BlogIndex() {
  const posts = await publishedPosts();
  const [lead, ...rest] = posts;

  return (
    <>
      <PageHeader
        eyebrow="Blog"
        title="Guides from"
        accent="the workbench."
        lede={`How-tos and straight answers from the people who pack your orders at ${site.name}.`}
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        {!lead ? (
          <p className="rounded-[26px] bg-white p-10 text-center text-duv-muted ring-1 ring-ink/8">First posts coming soon.</p>
        ) : (
          <>
            <Link href={`/blog/${lead.slug}`} className="group grid overflow-hidden rounded-[28px] bg-white ring-1 ring-ink/8 transition-shadow hover:shadow-card md:grid-cols-2">
              <Cover src={lead.cover} title={lead.title} className="aspect-[16/10] md:aspect-auto md:min-h-[22rem]" />
              <div className="flex flex-col justify-center p-6 sm:p-10">
                <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-flame-ink">
                  {lead.tag} · {readingMinutes(lead.body)} min read
                </p>
                <h2 className="mt-3 font-display text-[clamp(1.6rem,3vw,2.4rem)] font-extrabold leading-[1.05] tracking-[-0.035em] group-hover:text-iris">
                  {lead.title}
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-duv-muted">{lead.excerpt}</p>
                <p className="mt-5 text-[13px] text-duv-faint-ink">{niceDate(lead.publishedAt)}</p>
              </div>
            </Link>

            {rest.length > 0 && (
              <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((p) => (
                  <li key={p.id}>
                    <Link href={`/blog/${p.slug}`} className="group flex h-full flex-col overflow-hidden rounded-[24px] bg-white ring-1 ring-ink/8 transition-shadow hover:shadow-card">
                      <Cover src={p.cover} title={p.title} className="aspect-[16/10]" />
                      <div className="flex flex-1 flex-col p-5">
                        <p className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-flame-ink">
                          {p.tag} · {readingMinutes(p.body)} min
                        </p>
                        <h2 className="mt-2 font-display text-[19px] font-extrabold leading-snug tracking-tight group-hover:text-iris">{p.title}</h2>
                        <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-duv-muted">{p.excerpt}</p>
                        <p className="mt-auto pt-4 text-[12.5px] text-duv-faint-ink">{niceDate(p.publishedAt)}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </>
  );
}

