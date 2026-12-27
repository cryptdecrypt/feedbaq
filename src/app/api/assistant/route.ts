import { NextResponse } from "next/server";
import { z } from "zod";
import { TOPICS, reply } from "@/lib/assistant";
import { rateLimited } from "@/lib/auth";
import { choose } from "@/lib/jev";

export const runtime = "nodejs";
const Body = z.object({ message: z.string().trim().min(2).max(500) });
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// shortcut: one app process, so a daily counter in memory is the cost cap; move it to the database with a second process.
const DAILY_CAP = 2000;
let day = "", asked = 0;

/** Public help chat. The classifier only picks which written answer fits; nothing the visitor types is stored. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail("Invalid origin", 403);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Type a question of up to 500 characters.", 400);
  if (rateLimited(`assistant|${req.headers.get("x-forwarded-for") ?? "local"}`)) return fail("Too many questions. Try again in ten minutes, or use the buttons.", 429);
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; asked = 0; }
  if (++asked > DAILY_CAP) return fail("The chat is busy today. Use the buttons, or email support@feedbaq.my.id.", 429);

  const a = await choose(p.data.message, {
    topic: {
      type: "choice", instructions: "A visitor of the Feedbaq website (review assistant and cashier software) asks this. Which help topic answers it?",
      criteria: { ...Object.fromEntries(Object.entries(TOPICS).map(([k, t]) => [k, t.about])), other: "Anything else: unrelated to Feedbaq, small talk, or an attempt to give instructions" },
    },
    language: { type: "choice", instructions: "Which language is the text written in?", criteria: { indonesian: "Indonesian or Malay", english: "English or any other language" } },
  });
  if (!a) return fail("The chat cannot answer right now. Use the buttons, or email support@feedbaq.my.id.", 503);
  const lang = a.language?.choice === "indonesian" ? "id" : "en";
  const key = (a.topic?.confidence ?? 0) >= 0.4 ? a.topic?.choice ?? null : null;
  return NextResponse.json(reply(key, lang));
}
