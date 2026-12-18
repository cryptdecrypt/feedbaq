import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { audit, guard } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "id tidak valid" }, { status: 400 });
  const r = await db.execute(sql`SELECT n.id, n.body, n.created_at, u.name AS user_name FROM note n LEFT JOIN app_user u ON u.id = n.user_id
    WHERE n.feedback_id = ${id} ORDER BY n.id`);
  return NextResponse.json({ notes: r.rows });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  const id = Number((await ctx.params).id);
  const p = z.object({ body: z.string().trim().min(1).max(2000) }).safeParse(await req.json().catch(() => null));
  if (!Number.isInteger(id) || !p.success) return NextResponse.json({ error: "catatan kosong atau terlalu panjang" }, { status: 400 });
  const ok = await db.execute(sql`SELECT 1 FROM feedback WHERE id = ${id}`);
  if (!ok.rows[0]) return NextResponse.json({ error: "tidak ditemukan" }, { status: 404 });
  await db.execute(sql`INSERT INTO note (feedback_id, user_id, body) VALUES (${id}, ${g.user.id}, ${p.data.body})`);
  await audit(g.user.id, "note.added", String(id));
  return NextResponse.json({ ok: true });
}
