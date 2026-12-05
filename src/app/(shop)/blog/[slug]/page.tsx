import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { postBySlug, publishedPosts, parseBody, readingMinutes, type Inline } from "@/lib/blog";
import { Cover, niceDate } from "@/components/BlogBits";
import { site } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await postBySlug(slug);
  if (!p) return { title: "Post not found" };
  const image = p.cover ? (p.cover.startsWith("/") ? `${site.url}${p.cover}` : p.cover) : undefined;
  return {
    title: p.title,
    description: p.excerpt,
    alternates: { canonical: `/blog/${p.slug}` },
    openGraph: { type: "article", title: p.title, description: p.excerpt, images: image ? [image] : undefined },
  };
}

function Parts({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((x, i) =>
        x.t === "bold" ? (
          <strong key={i} className="font-bold text-ink">{x.v}</strong>
        ) : x.t === "link" ? (
          x.href?.startsWith("/") ? (
            <Link key={i} href={x.href} className="font-semibold text-iris underline underline-offset-4">{x.v}</Link>
          ) : (
            <a key={i} href={x.href} rel="noopener" className="font-semibold text-iris underline underline-offset-4">{x.v}</a>
          )
        ) : (
          <span key={i}>{x.v}</span>
        ),
      )}
    </>
  );
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = await postBySlug(slug);
  if (!post) notFound();
  const blocks = parseBody(post.body);
  const more = (await publishedPosts(4)).filter((p) => p.id !== post.id).slice(0, 3);

  const ld = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt ? post.publishedAt.replace(" ", "T") + "Z" : undefined,
    dateModified: post.updatedAt.replace(" ", "T") + "Z",
    author: { "@type": "Organization", name: site.name, url: site.url },
    publisher: { "@type": "Organization", name: site.name, logo: { "@type": "ImageObject", url: `${site.url}/brand/icon/duv-mark-512.png` } },
    mainEntityOfPage: `${site.url}/blog/${post.slug}`,
  };

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <header className="bg-ink text-white">
        <div className="mx-auto max-w-3xl px-4 pb-10 pt-12 sm:px-6 sm:pt-16">
          <Link href="/blog" className="text-[13px] font-semibold text-on-ink hover:text-white">← All posts</Link>
          <p className="mt-6 text-[12px] font-bold uppercase tracking-[0.18em] text-lime">
            {post.tag} · {readingMinutes(post.body)} min read
          </p>
          <h1 className="mt-3 font-display text-[clamp(2rem,5vw,3.4rem)] font-extrabold leading-[1.02] tracking-[-0.04em]">{post.title}</h1>
          {post.excerpt && <p className="mt-4 text-[17px] leading-relaxed text-on-ink">{post.excerpt}</p>}
          <p className="mt-5 text-[13px] text-on-ink/80">{post.author} · {niceDate(post.publishedAt)}</p>
        </div>
      </header>

      {post.cover && (
        <div className="mx-auto -mb-4 max-w-4xl px-4 pt-8 sm:px-6">
          <Cover src={post.cover} title={post.title} className="aspect-[16/9] rounded-[24px]" />
        </div>
      )}

      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="space-y-5 text-[17px] leading-[1.75] text-ink/85">
          {blocks.map((b, i) => {
            if (b.k === "h2")
              return <h2 key={i} className="pt-6 font-display text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-ink"><Parts parts={b.parts} /></h2>;
            if (b.k === "h3")
              return <h3 key={i} className="pt-3 font-display text-[20px] font-extrabold tracking-tight text-ink"><Parts parts={b.parts} /></h3>;
            if (b.k === "ul")
              return (
                <ul key={i} className="list-disc space-y-2 pl-6 marker:text-flame">
                  {b.items.map((it, j) => <li key={j}><Parts parts={it} /></li>)}
                </ul>
              );
            if (b.k === "ol")
              return (
                <ol key={i} className="list-decimal space-y-2 pl-6 marker:font-bold marker:text-iris">
                  {b.items.map((it, j) => <li key={j}><Parts parts={it} /></li>)}
                </ol>
              );
            return "parts" in b ? <p key={i}><Parts parts={b.parts} /></p> : null;
          })}
        </div>

        <div className="mt-14 rounded-[24px] bg-ink p-6 text-white sm:p-8">
          <p className="font-display text-xl font-extrabold">Questions about anything here?</p>
          <p className="mt-1 text-[14.5px] text-on-ink">A real person answers every message, usually the same day.</p>
          <Link href="/support" className="btn btn-lime mt-5">Ask us</Link>
        </div>
      </div>

      {more.length > 0 && (
        <aside className="mx-auto max-w-7xl px-4 pb-4 sm:px-6">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">Keep reading</h2>
          <ul className="mt-5 grid gap-5 sm:grid-cols-3">
            {more.map((p) => (
              <li key={p.id}>
                <Link href={`/blog/${p.slug}`} className="group block rounded-[22px] bg-white p-5 ring-1 ring-ink/8 hover:shadow-card">
                  <p className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-flame-ink">{p.tag}</p>
                  <p className="mt-2 font-display text-[17px] font-extrabold leading-snug group-hover:text-iris">{p.title}</p>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </article>
  );
}
