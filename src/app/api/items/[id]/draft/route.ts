import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { audit, guard } from "@/lib/auth";
import { draftReply } from "@/lib/llm";
import { addDraft, draftLimit, usedDrafts } from "@/lib/plans";

export const runtime = "nodejs";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  const cap = draftLimit(g.user.plans.echora);
  if (cap != null && (await usedDrafts(g.user.workspaceId)) >= cap)
    return NextResponse.json({ error: `You have used all ${cap.toLocaleString()} AI reply drafts for this month. They renew next month, or upgrade for more.` }, { status: 402 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const r = await db.execute(sql`SELECT text FROM feedback WHERE id = ${id} AND workspace_id = ${g.user.workspaceId}`);
  const row = r.rows[0] as { text: string } | undefined;
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const d = await draftReply(row.text);
  if (!d.ok) return NextResponse.json({ error: d.error }, { status: d.status });
  await addDraft(g.user.workspaceId);
  await audit(g.user.id, "reply.drafted", String(id));
  return NextResponse.json({ draft: d.text });
}
