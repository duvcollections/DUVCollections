import type { Metadata } from "next";
import Link from "next/link";
import { allPosts } from "@/lib/blog";
import { when } from "@/lib/support";

export const metadata: Metadata = { title: "Blog" };

export default async function BlogAdmin() {
  const posts = await allPosts();
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em]">Blog</h1>
          <p className="mt-1 text-[14px] text-duv-muted">Guides and news. Published posts appear at /blog and in the menu.</p>
        </div>
        <Link href="/admin/blog/new" className="btn btn-ink">New post</Link>
      </div>

      {posts.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-duv-line bg-white px-6 py-14 text-center">
          <p className="font-display text-lg font-extrabold">No posts yet</p>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-duv-line overflow-hidden rounded-2xl border border-duv-line bg-white shadow-card">
          {posts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
              <Link href={`/admin/blog/${p.id}`} className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-[15px] font-bold hover:text-iris">{p.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      p.status === "published" ? "bg-duv-mint/35 text-duv-green-ink" : "bg-mist text-duv-muted"
                    }`}
                  >
                    {p.status === "published" ? "Published" : "Draft"}
                  </span>
                  <span className="text-[12px] text-duv-faint-ink">{p.tag}</span>
                </span>
                <span className="mt-0.5 block truncate text-[13px] text-duv-muted">{p.excerpt}</span>
              </Link>
              <span className="text-[12px] text-duv-faint-ink">
                {p.publishedAt ? `Published ${when(p.publishedAt)}` : `Edited ${when(p.updatedAt)}`}
              </span>
              {p.status === "published" && (
                <Link href={`/blog/${p.slug}`} className="text-[12.5px] font-bold text-iris underline underline-offset-4">
                  View ↗
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
