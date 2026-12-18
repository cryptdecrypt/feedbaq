import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { audit, guard } from "@/lib/auth";

export const runtime = "nodejs";
const Body = z.object({ workflow: z.enum(["new", "reviewed", "replied", "resolved"]).optional(), assigneeId: z.number().int().nullable().optional() });

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  const id = Number((await ctx.params).id);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!Number.isInteger(id) || !p.success) return NextResponse.json({ error: "input tidak valid" }, { status: 400 });
  const cur = (await db.execute(sql`SELECT workflow, assignee_id FROM feedback WHERE id = ${id}`)).rows[0] as { workflow: string; assignee_id: number | null } | undefined;
  if (!cur) return NextResponse.json({ error: "tidak ditemukan" }, { status: 404 });
  if (p.data.assigneeId != null) {
    const ok = await db.execute(sql`SELECT 1 FROM app_user WHERE id = ${p.data.assigneeId}`);
    if (!ok.rows[0]) return NextResponse.json({ error: "penanggung jawab tidak ada" }, { status: 400 });
  }
  const wf = p.data.workflow ?? cur.workflow;
  const as = p.data.assigneeId === undefined ? cur.assignee_id : p.data.assigneeId;
  await db.execute(sql`UPDATE feedback SET workflow = ${wf}, assignee_id = ${as} WHERE id = ${id}`);
  if (wf !== cur.workflow) await audit(g.user.id, "feedback.workflow", String(id), { from: cur.workflow, to: wf });
  if (as !== cur.assignee_id) await audit(g.user.id, "feedback.assignee", String(id), { from: cur.assignee_id, to: as });
  return NextResponse.json({ ok: true });
}
