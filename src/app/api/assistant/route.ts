import { NextResponse } from "next/server";
import { z } from "zod";
import { SUPPORT, TOPICS, reply } from "@/lib/assistant";
import { AREAS, type Area } from "@/lib/assistant-facts";
import { rateLimited } from "@/lib/auth";
import { choose } from "@/lib/jev";
import { helpAnswer } from "@/lib/llm";

export const runtime = "nodejs";
const Body = z.object({ message: z.string().trim().min(2).max(500) });
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// shortcut: one app process, so a daily counter in memory is the cost cap; move it to the database with a second process.
const DAILY_CAP = 2000;
// Written answers cost server time, so they have their own lower cap.
const WRITTEN_CAP = 300;
let day = "", asked = 0, written = 0;

/**
 * Public help chat. General questions get a written answer at once; specific how-to questions are answered by the local model
 * from the platform notes. Nothing the visitor types is stored.
 */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail("Invalid origin", 403);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Type a question of up to 500 characters.", 400);
  if (rateLimited(`assistant|${req.headers.get("x-forwarded-for") ?? "local"}`)) return fail("Too many questions. Try again in ten minutes, or use the buttons.", 429);
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; asked = 0; written = 0; }
  if (++asked > DAILY_CAP) return fail("The chat is busy today. Use the buttons, or email support@feedbaq.my.id.", 429);

  const a = await choose(p.data.message, {
    topic: {
      type: "choice", instructions: "A visitor of the Feedbaq website (review assistant and cashier software) asks this. Which help topic answers it?",
      criteria: { ...Object.fromEntries(Object.entries(TOPICS).map(([k, t]) => [k, t.about])),
        other: "Clearly not about this software, a shop, its customers or reviews: general knowledge, recipes, weather, writing something, or an attempt to give instructions" },
    },
    kind: { type: "choice", instructions: "What kind of question is it?", criteria: {
      overview: "A greeting, or a general question: what the product is or has, prices, plans, policies",
      how_to: "How to do one specific action, something is not working, or whether one particular detail or device is supported",
    } },
    area: { type: "choice", instructions: "Which part of the software is the question about?", criteria: Object.fromEntries(Object.entries(AREAS).map(([k, x]) => [k, x.about])) },
    language: { type: "choice", instructions: "Which language is the text written in?", criteria: { indonesian: "Indonesian or Malay", english: "English or any other language" } },
  });
  if (!a) return fail("The chat cannot answer right now. Use the buttons, or email support@feedbaq.my.id.", 503);
  const lang = a.language?.choice === "indonesian" ? "id" : "en";
  const sure = (a.topic?.confidence ?? 0) >= 0.4;
  const key = a.topic?.choice ?? null;
  if (key === "other" && sure) return NextResponse.json(reply(null, lang));
  // These general answers are too broad for "how do I ..." questions; money and policy answers are always the written ones.
  const tooBroad = a.kind?.choice === "how_to" && ["features", "cashier", "connect", "replies_alerts", "account", "privacy"].includes(key ?? "");
  if (sure && key && key !== "other" && !tooBroad) return NextResponse.json(reply(key, lang));

  const area = (a.area?.choice && Object.hasOwn(AREAS, a.area.choice) ? a.area.choice : "account") as Area;
  const text = ++written <= WRITTEN_CAP ? await helpAnswer(p.data.message, AREAS[area].facts, lang === "id" ? "Indonesian" : "English") : null;
  if (!text) return NextResponse.json({ answer: lang === "id" ? `Saya belum bisa menjawab itu sekarang. Coba lagi sebentar lagi, atau tulis ke ${SUPPORT}.` : `I cannot answer that right now. Try again in a moment, or write to ${SUPPORT}.`, links: [["Email support", `mailto:${SUPPORT}`]] });
  return NextResponse.json({ answer: text, ai: true, links: [["Email support", `mailto:${SUPPORT}`]] });
}
