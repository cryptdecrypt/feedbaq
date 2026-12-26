import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { audit, destroySession, guard } from "@/lib/auth";
import { dropUnpaidOrders } from "@/lib/midtrans";

export const runtime = "nodejs";

/** Self-service deletion. Admin only; the caller must type DELETE. scope "reviews" keeps the workspace, "workspace" removes everything including users. */
export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const p = z.object({ scope: z.enum(["reviews", "workspace"]), confirm: z.string() }).safeParse(await req.json().catch(() => null));
  if (!p.success || p.data.confirm !== "DELETE") return NextResponse.json({ error: "Type DELETE to confirm." }, { status: 400 });
  const ws = g.user.workspaceId;

  if (p.data.scope === "reviews") {
    const r = await db.execute(sql`DELETE FROM feedback WHERE workspace_id = ${ws} RETURNING 1`);
    await audit(g.user.id, "data.reviews_deleted", undefined, { count: r.rows.length });
    return NextResponse.json({ ok: true, deleted: r.rows.length });
  }

  const w = (await db.execute(sql`SELECT paddle_sub_id, paddle_status FROM workspace WHERE id = ${ws}`)).rows[0] as { paddle_sub_id: string | null; paddle_status: string | null } | undefined;
  if (w?.paddle_sub_id && w.paddle_status && !["canceled", "cancelled"].includes(w.paddle_status))
    return NextResponse.json({ error: "Cancel your paid subscription first (Billing), then delete the workspace." }, { status: 409 });
  await dropUnpaidOrders(ws);
  await destroySession();
  await db.execute(sql`DELETE FROM app_user WHERE workspace_id = ${ws}`);
  await db.execute(sql`DELETE FROM workspace WHERE id = ${ws}`);
  return NextResponse.json({ ok: true });
}
