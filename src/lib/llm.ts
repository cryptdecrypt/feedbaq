import { redact } from "./redact";

const URL_ = process.env.OLLAMA_URL ?? "http://rp-ollama:11434";
const MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5:3b-instruct";

const SYSTEM = [
  "You write short replies from a business to a customer review.",
  "Always write the reply in the language named in the request.",
  "2 to 3 sentences, warm and professional, no emojis.",
  "Thank the customer. If the review is negative, apologize briefly and invite them to contact the business directly; do not promise refunds, discounts or specific fixes.",
  "Do not invent facts, names, prices or policies. Do not mention that you are an AI.",
  "Output only the reply text.",
].join(" ");

const STOP: Record<string, string[]> = {
  Indonesian: ["yang", "dan", "tidak", "saya", "sangat", "dengan", "untuk", "ini", "itu", "banget", "nya", "sudah", "kami", "juga", "tapi", "gak", "ga", "dari", "pada", "bisa", "lama", "kecewa", "bagus", "ramah"],
  English: ["the", "and", "was", "is", "to", "of", "my", "it", "very", "not", "this", "that", "with", "for", "had", "were", "you", "but"],
  German: ["der", "die", "das", "und", "ist", "nicht", "ich", "mit", "sehr", "war", "für", "aber", "wir", "auf", "ein", "eine", "es"],
  Spanish: ["el", "la", "los", "las", "y", "es", "no", "muy", "con", "para", "pero", "una", "que", "del", "por", "mi", "fue", "estaba"],
  French: ["le", "la", "les", "et", "est", "pas", "très", "avec", "pour", "mais", "une", "que", "des", "du", "je", "nous", "était", "ne"],
  Portuguese: ["o", "os", "as", "e", "não", "muito", "com", "para", "mas", "uma", "que", "do", "da", "foi", "meu", "estava", "você"],
  Italian: ["il", "lo", "gli", "e", "non", "molto", "con", "per", "ma", "una", "che", "del", "della", "è", "sono", "ho", "era"],
};

/** Name of the review's language, used to tell the model explicitly what to write in. */
export function detectLanguage(text: string): string | null {
  if (/[\u3040-\u30ff]/.test(text)) return "Japanese";
  if (/[\u4e00-\u9fff]/.test(text)) return "Chinese";
  if (/[\u0600-\u06ff]/.test(text)) return "Arabic";
  if (/[\u0900-\u097f]/.test(text)) return "Hindi";
  const words = text.toLowerCase().match(/[\p{L}]+/gu) ?? [];
  let best: string | null = null, top = 1;
  for (const [lang, list] of Object.entries(STOP)) {
    const set = new Set(list);
    const n = words.reduce((a, w) => a + (set.has(w) ? 1 : 0), 0);
    if (n > top) { top = n; best = lang; }
  }
  return best;
}

let busy = false;

export type DraftResult = { ok: true; text: string } | { ok: false; status: number; error: string };

/** Local LLM draft. The review is redacted first; nothing leaves the server. */
export async function draftReply(review: string): Promise<DraftResult> {
  if (busy) return { ok: false, status: 429, error: "A draft is already being written. Try again in a moment." };
  busy = true;
  const lang = detectLanguage(review);
  const langLine = lang ? `Write the reply in ${lang}.` : "Write the reply in the same language as the review.";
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
          { role: "user", content: `Customer review:\n"""\n${redact(review)}\n"""\n${langLine}` },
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
