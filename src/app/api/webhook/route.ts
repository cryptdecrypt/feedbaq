import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { audit, guard } from "@/lib/auth";
import { checkWebhookUrl, sendWebhook } from "@/lib/notify";

export const runtime = "nodejs";
const mask = (u: string | null) => (u ? `${new URL(u).origin}/…` : null);

export async function GET() {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const r = await db.execute(sql`SELECT webhook_url AS url FROM workspace WHERE id = ${g.user.workspaceId}`);
  return NextResponse.json({ url: mask((r.rows[0] as { url: string | null }).url) });
}

/** PUT {url} saves (empty string removes). POST {} sends a test message to the saved URL. */
export async function PUT(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const p = z.object({ url: z.string().max(500) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const url = p.data.url.trim();
  if (url) { const bad = await checkWebhookUrl(url); if (bad) return NextResponse.json({ error: bad }, { status: 400 }); }
  await db.execute(sql`UPDATE workspace SET webhook_url = ${url || null} WHERE id = ${g.user.workspaceId}`);
  await audit(g.user.id, url ? "webhook.set" : "webhook.removed");
  return NextResponse.json({ ok: true, url: mask(url || null) });
}

export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const r = await db.execute(sql`SELECT webhook_url AS url FROM workspace WHERE id = ${g.user.workspaceId}`);
  const url = (r.rows[0] as { url: string | null }).url;
  if (!url) return NextResponse.json({ error: "Save a webhook URL first." }, { status: 400 });
  const ok = await sendWebhook(url, "✅ Feedbaq test: escalations will be posted here.");
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "The endpoint did not accept the message." }, { status: 502 });
}
