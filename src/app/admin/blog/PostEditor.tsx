"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Post } from "@/lib/blog";

const TAGS = ["Guides", "Printing", "Jewelry", "Men's", "Style", "News"];

export function PostEditor({ post }: { post: Post | null }) {
  const router = useRouter();
  const [f, setF] = useState({
    title: post?.title ?? "",
    slug: post?.slug ?? "",
    excerpt: post?.excerpt ?? "",
    body: post?.body ?? "",
    cover: post?.cover ?? "",
    tag: post?.tag ?? "Guides",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set =
    (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setF({ ...f, [k]: e.target.value });

  async function save(publish: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/blog", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: post ? "update" : "create", id: post?.id, publish, ...f }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't save.");
      setMsg({ ok: true, text: publish ? "Published." : "Saved as draft." });
      if (!post && data.id) router.push(`/admin/blog/${data.id}`);
      else router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!post || !confirm("Delete this post for good?")) return;
    setBusy(true);
    const res = await fetch("/api/admin/blog", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "delete", id: post.id }),
    });
    setBusy(false);
    if (res.ok) router.push("/admin/blog");
    else setMsg({ ok: false, text: "Couldn't delete." });
  }

  const input =
    "w-full rounded-xl border border-duv-line bg-white px-3.5 py-2.5 text-[14.5px] focus:border-iris focus:outline-none";
  const label = "text-[12.5px] font-bold text-duv-muted";

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4 rounded-2xl border border-duv-line bg-white p-5 shadow-card sm:p-6">
        <label className="block">
          <span className={label}>Title</span>
          <input value={f.title} onChange={set("title")} className={`${input} mt-1 font-display text-lg font-bold`} />
        </label>
        <label className="block">
          <span className={label}>Summary — shown on the blog page and in Google</span>
          <textarea value={f.excerpt} onChange={set("excerpt")} rows={2} maxLength={300} className={`${input} mt-1`} />
        </label>
        <label className="block">
          <span className={label}>Post</span>
          <textarea value={f.body} onChange={set("body")} rows={22} className={`${input} mt-1 font-mono text-[13.5px] leading-relaxed`} />
        </label>
        <p className="text-[12px] leading-relaxed text-duv-faint-ink">
          Formatting: a blank line starts a new paragraph · <code>## Heading</code> · <code>### Smaller heading</code> ·
          lines starting <code>- </code> make a list · <code>**bold**</code> · <code>[link text](/shop/jewelry)</code>
        </p>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <div className="space-y-4 rounded-2xl border border-duv-line bg-white p-5 shadow-card">
          <label className="block">
            <span className={label}>Topic</span>
            <select value={f.tag} onChange={set("tag")} className={`${input} mt-1`}>
              {[...new Set([...TAGS, f.tag])].map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="block">
            <span className={label}>Cover image</span>
            <input value={f.cover} onChange={set("cover")} placeholder="/products/ebay/… or https://…" className={`${input} mt-1`} />
          </label>
          <label className="block">
            <span className={label}>Web address</span>
            <div className="mt-1 flex items-center text-[13px] text-duv-faint-ink">
              /blog/
              <input value={f.slug} onChange={set("slug")} placeholder="from the title" className={`${input} ml-1`} />
            </div>
          </label>
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" disabled={busy} onClick={() => save(true)} className="btn btn-ink justify-center disabled:opacity-50">
            {post?.status === "published" ? "Update post" : "Publish"}
          </button>
          <button type="button" disabled={busy} onClick={() => save(false)} className="rounded-full border border-duv-line px-4 py-2.5 text-[14px] font-bold hover:border-ink disabled:opacity-50">
            {post?.status === "published" ? "Unpublish (back to draft)" : "Save draft"}
          </button>
          {post && (
            <button type="button" disabled={busy} onClick={remove} className="mt-2 text-[13px] font-bold text-flame-ink underline underline-offset-4">
              Delete post
            </button>
          )}
        </div>
        {msg && (
          <p role="status" className={`text-[13px] font-semibold ${msg.ok ? "text-duv-green-ink" : "text-flame-ink"}`}>{msg.text}</p>
        )}
      </aside>
    </div>
  );
}
