import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { open } from "@/lib/secrets";
import { sendTelegramTo } from "@/lib/telegram";

function privateIp(ip: string) {
  if (ip.includes(":")) return !/^[23][0-9a-f]{3}:/i.test(ip) || /^2002:/i.test(ip); // only public IPv6; blocks loopback, local and IPv4-mapped forms
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
}

/** Only public https endpoints may be used as a webhook (no internal network targets). */
export async function checkWebhookUrl(raw: string): Promise<string | null> {
  let u: URL;
  try { u = new URL(raw); } catch { return "Enter a valid URL."; }
  if (u.protocol !== "https:") return "The webhook URL must start with https://";
  if (u.username || u.password) return "The URL must not contain credentials.";
  const host = u.hostname.replace(/^\[|\]$/g, "");
  try {
    const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    if (!addrs.length || addrs.some((a) => privateIp(a.address))) return "That address is not reachable from the public internet.";
  } catch { return "Could not resolve that host."; }
  return null;
}

/** Slack/Discord-compatible JSON message. Never throws. */
export async function sendWebhook(url: string, text: string): Promise<boolean> {
  try {
    if (await checkWebhookUrl(url)) return false;
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, content: text }), signal: AbortSignal.timeout(5000), redirect: "manual" });
    return r.ok;
  } catch { return false; }
}

/** Tells every alert channel the workspace set up. One channel failing does not stop the other. */
export async function notifyEscalation(workspaceId: number, review: string, rating: number | null) {
  const r = await db.execute(sql`SELECT webhook_url AS url, discord_url AS discord, telegram_token AS token, telegram_chat AS chat FROM workspace WHERE id = ${workspaceId}`);
  const w = r.rows[0] as { url: string | null; discord: string | null; token: string | null; chat: string | null } | undefined;
  if (!w) return;
  const stars = rating ? ` (${rating}★)` : "";
  const text = `🚨 Escalate now${stars}: ${review.replace(/\s+/g, " ").slice(0, 280)}`;
  await Promise.allSettled([
    w.url ? sendWebhook(w.url, text) : null,
    w.discord ? sendWebhook(w.discord, text) : null,
    w.token && w.chat ? (async () => sendTelegramTo(open(w.token!), w.chat!, text))() : null,
  ]);
}
