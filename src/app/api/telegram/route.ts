import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { audit, guard, rateLimited } from "@/lib/auth";
import { open, seal, secretsConfigured } from "@/lib/secrets";
import { CHAT, TOKEN, findChat, sendTelegramTo } from "@/lib/telegram";

export const runtime = "nodejs";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const saved = async (ws: number) => (await db.execute(sql`SELECT telegram_token AS token, telegram_chat AS chat FROM workspace WHERE id = ${ws}`)).rows[0] as { token: string | null; chat: string | null };

export async function GET() {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const s = await saved(g.user.workspaceId);
  return NextResponse.json({ available: secretsConfigured(), chat: s.token ? s.chat : null });
}

/** PUT {token, chat?} sends a test message and saves only when it arrives. PUT {token: ""} removes. */
export async function PUT(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const p = z.object({ token: z.string().trim().max(100), chat: z.string().trim().max(40).default("") }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid request");
  const ws = g.user.workspaceId;
  if (!p.data.token) {
    await db.execute(sql`UPDATE workspace SET telegram_token = NULL, telegram_chat = NULL WHERE id = ${ws}`);
    await audit(g.user.id, "telegram.removed");
    return NextResponse.json({ ok: true, chat: null });
  }
  if (!secretsConfigured()) return fail("Telegram alerts are not available on this server yet.");
  if (!TOKEN.test(p.data.token)) return fail("That does not look like a bot token. Copy the whole token from @BotFather.");
  if (rateLimited(`telegram:${ws}`)) return fail("Too many tries. Wait ten minutes.", 429);
  const chat = p.data.chat || (await findChat(p.data.token));
  if (!chat) return fail("No message found. Open your bot in Telegram, press Start or send it any message, then save again.");
  if (!CHAT.test(chat)) return fail("The chat ID should be a number, or @name for a public channel.");
  if (!(await sendTelegramTo(p.data.token, chat, "✅ Feedbaq connected. Urgent reviews will be posted here."))) return fail("Telegram did not accept the message. Check the token and that the bot may post in that chat.");
  await db.execute(sql`UPDATE workspace SET telegram_token = ${seal(p.data.token)}, telegram_chat = ${chat} WHERE id = ${ws}`);
  await audit(g.user.id, "telegram.set");
  return NextResponse.json({ ok: true, chat });
}

export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  if (rateLimited(`telegram:${g.user.workspaceId}`)) return fail("Too many tries. Wait ten minutes.", 429);
  const s = await saved(g.user.workspaceId);
  if (!s.token || !s.chat) return fail("Connect Telegram first.");
  const ok = await sendTelegramTo(open(s.token), s.chat, "✅ Feedbaq test: urgent reviews will be posted here.");
  return ok ? NextResponse.json({ ok: true }) : fail("Telegram did not accept the message.", 502);
}
