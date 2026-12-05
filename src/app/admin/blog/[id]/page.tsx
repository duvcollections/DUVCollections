import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { postById } from "@/lib/blog";
import { PostEditor } from "../PostEditor";

export const metadata: Metadata = { title: "Edit post" };

/** /admin/blog/new starts an empty post; /admin/blog/12 edits post 12. */
export default async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = id === "new" ? null : await postById(Number(id));
  if (id !== "new" && !post) notFound();
  return (
    <>
      <Link href="/admin/blog" className="text-[13px] font-bold text-duv-violet underline underline-offset-4">← All posts</Link>
      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-[-0.03em]">{post ? "Edit post" : "New post"}</h1>
      <PostEditor key={post?.id ?? "new"} post={post} />
    </>
  );
}
