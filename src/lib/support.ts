import { getDb } from "@/lib/db";

/**
 * The support inbox.
 *
 * Every message from the website's support form becomes a thread here before
 * any email is attempted, so a message is never lost to a mail hiccup. Staff
 * read and reply from Admin → Support; replies are stored on the same thread.
 */

export type ThreadStatus = "open" | "answered" | "closed";

export type Thread = {
  id: number;
  token: string;
  email: string;
  name: string;
  subject: string;
  topic: string;
  orderRef: string | null;
  status: ThreadStatus;
  source: "form" | "email";
  createdAt: string;
  updatedAt: string;
  /** Number of messages, and a preview of the newest. List views only. */
  count?: number;
  preview?: string;
  lastDirection?: "in" | "out";
};

export type Message = {
  id: number;
  direction: "in" | "out";
  author: string;
  body: string;
  createdAt: string;
};

type Row = Record<string, unknown>;

const thread = (r: Row): Thread => ({
  id: Number(r.id),
  token: String(r.token),
  email: String(r.email),
  name: String(r.name ?? ""),
  subject: String(r.subject),
  topic: String(r.topic ?? "general"),
  orderRef: r.order_ref ? String(r.order_ref) : null,
  status: (["open", "answered", "closed"].includes(String(r.status)) ? r.status : "open") as ThreadStatus,
  source: r.source === "email" ? "email" : "form",
  createdAt: String(r.created_at),
  updatedAt: String(r.updated_at),
  count: r.count === undefined ? undefined : Number(r.count),
  preview: r.preview === undefined ? undefined : String(r.preview ?? ""),
  lastDirection: r.last_direction === "out" ? "out" : r.last_direction === "in" ? "in" : undefined,
});

function newToken(): string {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** Ticket number customers see in subjects: short, stable, not guessable as an id. */
export const ticketRef = (t: Pick<Thread, "id">) => `DUV-${String(t.id).padStart(4, "0")}`;

export async function createThread(input: {
  email: string;
  name: string;
  subject: string;
  topic: string;
  orderRef: string | null;
  body: string;
  source?: "form" | "email";
}): Promise<Thread | null> {
  const db = await getDb();
  if (!db) return null;
  const token = newToken();
  const t = await db
    .prepare(
      `INSERT INTO support_threads (token, email, name, subject, topic, order_ref, source)
       VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *`,
    )
    .bind(token, input.email, input.name, input.subject, input.topic, input.orderRef, input.source ?? "form")
    .first<Row>();
  if (!t) return null;
  await db
    .prepare("INSERT INTO support_messages (thread_id, direction, author, body) VALUES (?, 'in', ?, ?)")
    .bind(Number(t.id), input.email, input.body)
    .run();
  return thread(t);
}

export async function listThreads(status: ThreadStatus | "all" = "all"): Promise<Thread[]> {
  const db = await getDb();
  if (!db) return [];
  const where = status === "all" ? "" : "WHERE t.status = ?";
  const stmt = db.prepare(
    `SELECT t.*,
       (SELECT COUNT(*) FROM support_messages m WHERE m.thread_id = t.id) AS count,
       (SELECT substr(body, 1, 160) FROM support_messages m WHERE m.thread_id = t.id ORDER BY id DESC LIMIT 1) AS preview,
       (SELECT direction FROM support_messages m WHERE m.thread_id = t.id ORDER BY id DESC LIMIT 1) AS last_direction
     FROM support_threads t ${where}
     ORDER BY t.updated_at DESC LIMIT 200`,
  );
  const { results } = await (status === "all" ? stmt : stmt.bind(status)).all<Row>();
  return results.map(thread);
}

export async function countOpen(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  try {
    const r = await db.prepare("SELECT COUNT(*) AS n FROM support_threads WHERE status = 'open'").first<{ n: number }>();
    return Number(r?.n ?? 0);
  } catch {
    return 0;
  }
}

export async function getThread(id: number): Promise<{ thread: Thread; messages: Message[] } | null> {
  const db = await getDb();
  if (!db) return null;
  const t = await db.prepare("SELECT * FROM support_threads WHERE id = ?").bind(id).first<Row>();
  if (!t) return null;
  const { results } = await db
    .prepare("SELECT * FROM support_messages WHERE thread_id = ? ORDER BY id")
    .bind(id)
    .all<Row>();
  return {
    thread: thread(t),
    messages: results.map((m) => ({
      id: Number(m.id),
      direction: m.direction === "out" ? "out" : "in",
      author: String(m.author),
      body: String(m.body),
      createdAt: String(m.created_at),
    })),
  };
}

export async function addMessage(
  threadId: number,
  direction: "in" | "out",
  author: string,
  body: string,
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const status: ThreadStatus = direction === "out" ? "answered" : "open";
  await db.batch([
    db
      .prepare("INSERT INTO support_messages (thread_id, direction, author, body) VALUES (?, ?, ?, ?)")
      .bind(threadId, direction, author, body),
    db
      .prepare("UPDATE support_threads SET status = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(status, threadId),
  ]);
}

export async function setStatus(threadId: number, status: ThreadStatus): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .prepare("UPDATE support_threads SET status = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(status, threadId)
    .run();
}

/** D1 stores UTC without a zone marker; show it in Texas time. */
export function when(utc: string): string {
  return new Date(utc.replace(" ", "T") + "Z").toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Chicago",
  });
}

