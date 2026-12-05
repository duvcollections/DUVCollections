/**
 * Workers AI, for drafting text that a person then reviews. Nothing produced
 * here is ever sent to a customer without staff reading and sending it.
 */
type AI = { run(model: string, input: unknown): Promise<{ response?: string }> };

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

async function ai(): Promise<AI | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const ctx = await getCloudflareContext({ async: true });
    return ((ctx.env as unknown as Record<string, unknown>).AI as AI) ?? null;
  } catch {
    return null;
  }
}

export async function draft(system: string, user: string): Promise<string> {
  const model = await ai();
  if (!model) throw new Error("AI drafting isn't available here.");
  const out = await model.run(MODEL, {
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    max_tokens: 600,
    temperature: 0.4,
  });
  return (out.response ?? "").trim();
}
