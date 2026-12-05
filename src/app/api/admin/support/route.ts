import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AccessError } from "@/lib/access";
import { getThread, addMessage, setStatus, ticketRef, type ThreadStatus } from "@/lib/support";
import { sendSupportReply } from "@/lib/email";

/**
 * Admin → Support actions: reply to a thread, or change its status.
 *
 * A reply is emailed first and only stored once the email went out, so the
 * thread never shows an answer the customer didn't receive.
 */
export async function POST(req: NextRequest) {
  let actor: string;
  try {
    actor = (await requireAdmin()).email;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof AccessError ? err.message : "Not authorised." },
      { status: 403 },
    );
  }

  let body: { action?: string; id?: number; reply?: string; status?: string; staffName?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const id = Number(body.id);
  const found = Number.isInteger(id) ? await getThread(id) : null;
  if (!found) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  const { thread, messages } = found;

  if (body.action === "status") {
    const status = body.status as ThreadStatus;
    if (!["open", "answered", "closed"].includes(status)) {
      return NextResponse.json({ error: "Unknown status." }, { status: 400 });
    }
    await setStatus(thread.id, status);
    console.log(`[support] ${actor} set ${ticketRef(thread)} to ${status}`);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "reply") {
    const reply = String(body.reply ?? "").trim();
    if (reply.length < 2) return NextResponse.json({ error: "Write a reply first." }, { status: 400 });
    if (reply.length > 8000) return NextResponse.json({ error: "That reply is too long." }, { status: 400 });
    const staffName = String(body.staffName ?? "").trim().slice(0, 60) || "The DUV team";

    const sent = await sendSupportReply({
      to: thread.email,
      name: thread.name,
      ticket: ticketRef(thread),
      subject: thread.subject,
      reply,
      staffName,
      history: messages,
    });
    if (!sent.ok) {
      console.error(`[support] reply to ${ticketRef(thread)} failed: ${sent.error}`);
      return NextResponse.json({ error: `The email didn't send: ${sent.error}` }, { status: 502 });
    }
    await addMessage(thread.id, "out", `${staffName} <${actor}>`, reply);
    console.log(`[support] ${actor} replied to ${ticketRef(thread)}`);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
