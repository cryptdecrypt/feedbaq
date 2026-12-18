import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { guard } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const r = await db.execute(sql`SELECT a.id, a.action, a.target, a.detail, a.created_at, u.name AS user_name
    FROM audit_log a LEFT JOIN app_user u ON u.id = a.user_id WHERE a.workspace_id = ${g.user.workspaceId} ORDER BY a.id DESC LIMIT 100`);
  return NextResponse.json({ entries: r.rows });
}
