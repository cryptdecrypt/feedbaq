import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/db";
import { audit, guard } from "@/lib/auth";
import { replyToken } from "@/lib/sources";
import { REPLY_LIMIT, sendReply, type ReplySource } from "@/lib/store-reply";

export const runtime = "nodejs";

/** Posts the text a person approved to the platform the review came from. It is public there. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const id = Number((await ctx.params).id);
  const body = (await req.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!Number.isInteger(id) || !text) return NextResponse.json({ error: "Write a reply first." }, { status: 400 });
  const row = (await db.execute(sql`SELECT f.ext_id, s.type, s.config, s.secret FROM feedback f JOIN source_conn s ON s.id = f.source_id AND s.workspace_id = f.workspace_id
    WHERE f.id = ${id} AND f.workspace_id = ${g.user.workspaceId}`)).rows[0] as { ext_id: string | null; type: string; config: Record<string, string>; secret: string | null } | undefined;
  if (!row?.ext_id || !(row.type in REPLY_LIMIT)) return NextResponse.json({ error: "This review cannot be answered from here. Copy the reply and post it on the platform." }, { status: 409 });
  const type = row.type as ReplySource;
  if (text.length > REPLY_LIMIT[type]) return NextResponse.json({ error: `The platform accepts at most ${REPLY_LIMIT[type]} characters.` }, { status: 400 });
  const token = await replyToken(type, row.secret).catch(() => null);
  if (!token) return NextResponse.json({ error: "The saved key no longer works. Connect this source again." }, { status: 409 });
  const sent = await sendReply(type, token, row.config, row.ext_id, text).catch(() => ({ ok: false as const, error: "The platform did not answer. Check there before sending again." }));
  if (!sent.ok) return NextResponse.json({ error: sent.error }, { status: 502 });
  await db.execute(sql`UPDATE feedback SET workflow = 'replied' WHERE id = ${id} AND workspace_id = ${g.user.workspaceId}`);
  await audit(g.user.id, "reply.posted", String(id));
  return NextResponse.json({ ok: true });
}
