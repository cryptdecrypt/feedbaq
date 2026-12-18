import { redact } from "./redact";

const URL_ = process.env.OLLAMA_URL ?? "http://rp-ollama:11434";
const MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5:3b-instruct";

const SYSTEM = [
  "You write short replies from a business to a customer review.",
  "Reply in the same language as the review.",
  "2 to 3 sentences, warm and professional, no emojis.",
  "Thank the customer. If the review is negative, apologize briefly and invite them to contact the business directly; do not promise refunds, discounts or specific fixes.",
  "Do not invent facts, names, prices or policies. Do not mention that you are an AI.",
  "Output only the reply text.",
].join(" ");

let busy = false;

export type DraftResult = { ok: true; text: string } | { ok: false; status: number; error: string };

/** Local LLM draft. The review is redacted first; nothing leaves the server. */
export async function draftReply(review: string): Promise<DraftResult> {
  if (busy) return { ok: false, status: 429, error: "A draft is already being written. Try again in a moment." };
  busy = true;
  try {
    const res = await fetch(`${URL_}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        options: { temperature: 0.4, num_predict: 200 },
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Customer review:\n"""\n${redact(review)}\n"""\nWrite the reply.` },
        ],
      }),
    });
    if (!res.ok) return { ok: false, status: 503, error: "Reply drafts are unavailable right now." };
    const j = (await res.json()) as { message?: { content?: string } };
    const text = (j.message?.content ?? "").trim().replace(/^["“]|["”]$/g, "");
    if (!text) return { ok: false, status: 503, error: "No draft was produced. Try again." };
    return { ok: true, text: text.slice(0, 1200) };
  } catch {
    return { ok: false, status: 503, error: "Reply drafts are not enabled on this server." };
  } finally {
    busy = false;
  }
}
