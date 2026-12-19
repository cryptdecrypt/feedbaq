import { createHash, randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { audit, guard } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const r = await db.execute(sql`SELECT id, name, prefix, created_at, last_used_at FROM api_key WHERE workspace_id = ${g.user.workspaceId} ORDER BY id DESC`);
  return NextResponse.json({ keys: r.rows });
}

export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const p = z.object({ name: z.string().trim().min(1).max(60) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Give the key a name." }, { status: 400 });
  const n = await db.execute(sql`SELECT count(*)::int AS n FROM api_key WHERE workspace_id = ${g.user.workspaceId}`);
  if ((n.rows[0] as { n: number }).n >= 10) return NextResponse.json({ error: "Up to 10 keys per workspace." }, { status: 400 });
  const key = `fq_${randomBytes(24).toString("hex")}`;
  const hash = createHash("sha256").update(key).digest("hex");
  await db.execute(sql`INSERT INTO api_key (workspace_id, name, key_hash, prefix) VALUES (${g.user.workspaceId}, ${p.data.name}, ${hash}, ${key.slice(0, 7)})`);
  await audit(g.user.id, "apikey.created", p.data.name);
  return NextResponse.json({ key }); // shown once; only the hash is stored
}

export async function DELETE(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await db.execute(sql`DELETE FROM api_key WHERE id = ${id} AND workspace_id = ${g.user.workspaceId}`);
  await audit(g.user.id, "apikey.revoked", String(id));
  return NextResponse.json({ ok: true });
}
