import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { db, ensureSchema } from "@/db";
import { feedback } from "@/db/schema";

export const runtime = "nodejs";

/** Tandai semua item selesai/error sebagai pending agar diklasifikasi ulang dengan topik terbaru. */
export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const a = await db.update(feedback).set({ status: "pending", error: null }).where(and(eq(feedback.workspaceId, g.user.workspaceId), eq(feedback.status, "done"))).returning({ id: feedback.id });
  const b = await db.update(feedback).set({ status: "pending", error: null }).where(and(eq(feedback.workspaceId, g.user.workspaceId), eq(feedback.status, "error"))).returning({ id: feedback.id });
  return NextResponse.json({ reset: a.length + b.length });
}
