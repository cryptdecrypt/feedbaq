import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { audit, guard } from "@/lib/auth";
import { isFree } from "@/lib/plan-limits";
import { HOSTED } from "@/lib/plans";
import { SCHEDULES, runSource } from "@/lib/sources";

export const runtime = "nodejs";
export const maxDuration = 120;
type Ctx = { params: Promise<{ id: string }> };

/** PATCH {enabled?, every?}; POST = run now; DELETE removes the source (reviews already pulled stay). */
export async function PATCH(req: Request, ctx: Ctx) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const id = Number((await ctx.params).id);
  const p = z.object({ enabled: z.boolean().optional(), every: z.enum(["hourly", "daily", "weekly"]).optional() }).safeParse(await req.json().catch(() => null));
  if (!Number.isInteger(id) || !p.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (p.data.every && HOSTED && isFree(g.user.plans.echora) && SCHEDULES[p.data.every] < SCHEDULES.daily) return NextResponse.json({ error: "Hourly sync is part of the paid plans." }, { status: 402 });
  if (p.data.enabled !== undefined) await db.execute(sql`UPDATE source_conn SET enabled = ${p.data.enabled}, fail_count = 0, next_run_at = now() WHERE id = ${id} AND workspace_id = ${g.user.workspaceId}`);
  if (p.data.every) await db.execute(sql`UPDATE source_conn SET every_minutes = ${SCHEDULES[p.data.every]} WHERE id = ${id} AND workspace_id = ${g.user.workspaceId}`);
  return NextResponse.json({ ok: true });
}

export async function POST(req: Request, ctx: Ctx) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const id = Number((await ctx.params).id);
  const r = await db.execute(sql`SELECT id, workspace_id, type, config, secret, every_minutes, fail_count FROM source_conn WHERE id = ${id} AND workspace_id = ${g.user.workspaceId}`);
  if (!r.rows[0]) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const out = await runSource(r.rows[0] as Parameters<typeof runSource>[0]);
  return out.error ? NextResponse.json({ error: out.error }, { status: 502 }) : NextResponse.json({ ok: true, added: out.added });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const id = Number((await ctx.params).id);
  await db.execute(sql`DELETE FROM source_conn WHERE id = ${id} AND workspace_id = ${g.user.workspaceId}`);
  await audit(g.user.id, "source.deleted", String(id));
  return NextResponse.json({ ok: true });
}
