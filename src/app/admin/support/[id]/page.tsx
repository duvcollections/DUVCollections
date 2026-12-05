import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getThread, ticketRef, when } from "@/lib/support";
import { requireAdmin } from "@/lib/access";
import { ReplyBox } from "./ReplyBox";

export const metadata: Metadata = { title: "Conversation" };

export default async function SupportThread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = await getThread(Number(id));
  if (!found) notFound();
  const { thread: t, messages } = found;
  const me = (await requireAdmin()).email;

  return (
    <>
      <Link href="/admin/support" className="text-[13px] font-bold text-duv-violet underline underline-offset-4">
        ← All conversations
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-[12px] text-duv-faint-ink">{ticketRef(t)}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">{t.subject}</h1>
          <p className="mt-1 text-[14px] text-duv-muted">
            {t.name} · <a href={`mailto:${t.email}`} className="underline underline-offset-4">{t.email}</a>
            {t.orderRef && (
              <>
                {" "}· Order <span className="font-mono font-semibold text-duv-plum">{t.orderRef}</span>
              </>
            )}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <ol className="flex flex-col gap-4">
          {messages.map((m) => (
            <li
              key={m.id}
              className={`max-w-[46rem] rounded-2xl border p-4 shadow-card sm:p-5 ${
                m.direction === "out"
                  ? "ml-auto border-iris/25 bg-iris/[0.06]"
                  : "border-duv-line bg-white"
              }`}
            >
              <p className="flex flex-wrap justify-between gap-2 text-[12px] text-duv-faint-ink">
                <span className="font-bold text-duv-plum">
                  {m.direction === "out" ? m.author.replace(/ <.*>$/, "") + " (DUV)" : t.name || t.email}
                </span>
                <span>{when(m.createdAt)}</span>
              </p>
              <div className="mt-2 whitespace-pre-wrap text-[14.5px] leading-relaxed">{m.body}</div>
            </li>
          ))}
        </ol>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <ReplyBox id={t.id} status={t.status} customer={t.name || t.email} me={me} />
        </div>
      </div>
    </>
  );
}
