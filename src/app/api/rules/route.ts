import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { audit, guard } from "@/lib/auth";

export const runtime = "nodejs";

const Body = z.object({
  name: z.string().trim().min(1).max(60),
  cond: z.object({
    minUrgency: z.number().min(0).max(4).optional(), maxSentiment: z.number().min(0).max(4).optional(),
    categories: z.array(z.string().max(40)).max(10).optional(), needsHuman: z.boolean().optional(),
  }).refine((c) => Object.keys(c).length > 0, "Add at least one condition"),
  action: z.object({
    assigneeId: z.number().int().optional(), workflow: z.enum(["reviewed", "replied", "resolved"]).optional(), notify: z.boolean().optional(),
  }).refine((a) => a.assigneeId != null || a.workflow != null, "Choose an action"),
});

export async function GET() {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const r = await db.execute(sql`SELECT id, name, enabled, cond, action FROM auto_rule WHERE workspace_id = ${g.user.workspaceId} ORDER BY id`);
  return NextResponse.json({ rules: r.rows });
}

export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Invalid rule" }, { status: 400 });
  const n = (await db.execute(sql`SELECT count(*)::int AS n FROM auto_rule WHERE workspace_id = ${g.user.workspaceId}`)).rows[0] as { n: number };
  if (n.n >= 20) return NextResponse.json({ error: "Up to 20 rules per workspace" }, { status: 400 });
  if (p.data.action.assigneeId != null) {
    const ok = await db.execute(sql`SELECT 1 FROM app_user WHERE id = ${p.data.action.assigneeId} AND workspace_id = ${g.user.workspaceId}`);
    if (!ok.rows[0]) return NextResponse.json({ error: "Assignee does not exist" }, { status: 400 });
  }
  await db.execute(sql`INSERT INTO auto_rule (workspace_id, name, cond, action) VALUES (${g.user.workspaceId}, ${p.data.name}, ${JSON.stringify(p.data.cond)}::jsonb, ${JSON.stringify(p.data.action)}::jsonb)`);
  await audit(g.user.id, "rule.created", p.data.name);
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  const p = z.object({ id: z.number().int(), enabled: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  await db.execute(sql`UPDATE auto_rule SET enabled = ${p.data.enabled} WHERE id = ${p.data.id} AND workspace_id = ${g.user.workspaceId}`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await db.execute(sql`DELETE FROM auto_rule WHERE id = ${id} AND workspace_id = ${g.user.workspaceId}`);
  await audit(g.user.id, "rule.deleted", String(id));
  return NextResponse.json({ ok: true });
}
