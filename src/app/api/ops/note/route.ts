import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { opsGuard } from "@/lib/ops-guard";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const g = await opsGuard(req);
  if ("res" in g) return g.res;
  const p = z.object({ workspaceId: z.number().int().positive().max(2147483647), note: z.string().trim().max(2000) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  await db.execute(sql`INSERT INTO ops_note (workspace_id, note) SELECT id, ${p.data.note} FROM workspace WHERE id = ${p.data.workspaceId}
    ON CONFLICT (workspace_id) DO UPDATE SET note = excluded.note, updated_at = now()`);
  return NextResponse.json({ ok: true });
}
