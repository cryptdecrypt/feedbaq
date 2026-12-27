import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { audit, guard } from "@/lib/auth";
import { checkWebhookUrl, sendWebhook } from "@/lib/notify";

export const runtime = "nodejs";
const mask = (u: string | null) => (u ? `${new URL(u).origin}/…` : null);

const Channel = z.enum(["slack", "discord"]).default("slack");
/** The Slack box also holds any other Slack-compatible webhook, so it is the original column. */
const column = (c: "slack" | "discord") => sql.raw(c === "discord" ? "discord_url" : "webhook_url");
const saved = async (ws: number) => (await db.execute(sql`SELECT webhook_url AS slack, discord_url AS discord FROM workspace WHERE id = ${ws}`)).rows[0] as { slack: string | null; discord: string | null };

export async function GET() {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const u = await saved(g.user.workspaceId);
  return NextResponse.json({ slack: mask(u.slack), discord: mask(u.discord) });
}

/** PUT {channel, url} saves (empty string removes). POST {channel} sends a test message to the saved URL. */
export async function PUT(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const p = z.object({ channel: Channel, url: z.string().max(500) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { channel } = p.data, url = p.data.url.trim();
  if (url && channel === "discord" && !/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(url)) return NextResponse.json({ error: "A Discord webhook starts with https://discord.com/api/webhooks/" }, { status: 400 });
  if (url) { const bad = await checkWebhookUrl(url); if (bad) return NextResponse.json({ error: bad }, { status: 400 }); }
  await db.execute(sql`UPDATE workspace SET ${column(channel)} = ${url || null} WHERE id = ${g.user.workspaceId}`);
  await audit(g.user.id, url ? "webhook.set" : "webhook.removed", channel);
  return NextResponse.json({ ok: true, url: mask(url || null) });
}

export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const p = z.object({ channel: Channel }).safeParse(await req.json().catch(() => null));
  const url = p.success ? (await saved(g.user.workspaceId))[p.data.channel] : null;
  if (!url) return NextResponse.json({ error: "Save a webhook URL first." }, { status: 400 });
  const ok = await sendWebhook(url, "✅ Feedbaq test: escalations will be posted here.");
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "The endpoint did not accept the message." }, { status: 502 });
}
