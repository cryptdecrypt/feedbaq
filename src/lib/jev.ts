import { QUESTIONS, QUESTION_NAMES, type Labels } from "./rubric";
import { redact } from "./redact";

const URL = "https://api.typesafe.ai/v1/systemone";
const MODEL = "jev-latest";
const MIN_INTERVAL_MS = 500; // <= 2 req/s ke Jev

// Antarmuka abstrak supaya penyedia bisa diganti tanpa mengubah aplikasi.
export interface Classifier {
  classify(text: string): Promise<Labels>;
}

type Answer = { noul?: number; score?: number };

export class JevClassifier implements Classifier {
  private last = 0;
  constructor(private apiKey: string) {}

  private async throttle() {
    const wait = this.last + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.last = Date.now();
  }

  async classify(text: string): Promise<Labels> {
    await this.throttle();
    const res = await fetch(URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "reviewpilot/0.1",
      },
      // Redaksi dijalankan di sini, jadi tidak ada jalur kode yang melewatinya.
      body: JSON.stringify({ model: MODEL, state: { text: redact(text) }, questions: QUESTIONS }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new JevError(res.status);
    const data = (await res.json()) as { answers?: Record<string, Answer> };
    const a = data.answers ?? {};
    const out = {} as Record<string, number | null>;
    for (const name of QUESTION_NAMES) {
      const v = a[name];
      out[name] = typeof v?.noul === "number" ? v.noul : typeof v?.score === "number" ? v.score : null;
    }
    return out as Labels;
  }
}

export class JevError extends Error {
  constructor(public status: number) {
    super(`Jev HTTP ${status}`);
  }
  /** 401/403/429: hentikan batch, jangan terus menembak. */
  get fatal() {
    return this.status === 401 || this.status === 403 || this.status === 429;
  }
}

export function getClassifier(): Classifier {
  const key = process.env.JEV_API_KEY;
  if (!key) throw new Error("JEV_API_KEY belum diisi di .env");
  return new JevClassifier(key);
}
