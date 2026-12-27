import type { Labels, Question } from "./rubric";
import { redact } from "./redact";

const URL = "https://api.typesafe.ai/v1/systemone";
const MODEL = "jev-latest";
const MIN_INTERVAL_MS = 500; // <= 2 req/s ke Jev

// Antarmuka abstrak supaya penyedia bisa diganti tanpa mengubah aplikasi.
export interface Classifier {
  classify(text: string, questions: Record<string, Question>): Promise<Labels>;
}

type Answer = { noul?: number; score?: number };

// Shared by every caller in the process: each run makes its own classifier, but the service limit is one.
let nextAt = 0;

async function throttle() {
  const at = Math.max(Date.now(), nextAt);
  nextAt = at + MIN_INTERVAL_MS; // reserved before waiting, so parallel callers queue up
  if (at > Date.now()) await new Promise((r) => setTimeout(r, at - Date.now()));
}

type ChoiceQuestion = { type: "choice"; instructions: string; criteria: Record<string, string> };
/** Multiple-choice questions about a short text (the help chat). Redacted like reviews. Null when the service is unavailable. */
export async function choose(text: string, questions: Record<string, ChoiceQuestion>) {
  const key = process.env.JEV_API_KEY;
  if (!key) return null;
  await throttle();
  try {
    const res = await fetch(URL, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "User-Agent": "feedbaq/0.2" }, body: JSON.stringify({ model: MODEL, state: { text: redact(text) }, questions }), signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return ((await res.json()) as { answers?: Record<string, { choice?: string; confidence?: number }> }).answers ?? null;
  } catch { return null; }
}

export class JevClassifier implements Classifier {
  constructor(private apiKey: string) {}

  async classify(text: string, questions: Record<string, Question>): Promise<Labels> {
    await throttle();
    const res = await fetch(URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "feedbaq/0.2",
      },
      // Redaksi dijalankan di sini, jadi tidak ada jalur kode yang melewatinya.
      body: JSON.stringify({ model: MODEL, state: { text: redact(text) }, questions }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new JevError(res.status);
    const data = (await res.json()) as { answers?: Record<string, Answer> };
    const a = data.answers ?? {};
    const out: Labels = {};
    for (const name of Object.keys(questions)) {
      const v = a[name];
      out[name] = typeof v?.noul === "number" ? v.noul : typeof v?.score === "number" ? v.score : null;
    }
    return out;
  }
}

export class JevError extends Error {
  constructor(public status: number) {
    super(`Classification service error (HTTP ${status})`);
  }
  /** 401/403/429: hentikan batch, jangan terus menembak. */
  get fatal() {
    return this.status === 401 || this.status === 403 || this.status === 429;
  }
}

export function getClassifier(): Classifier {
  const key = process.env.JEV_API_KEY;
  if (!key) throw new Error("JEV_API_KEY is not set in .env");
  return new JevClassifier(key);
}
