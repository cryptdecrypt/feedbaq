import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/db";
import { feedback } from "@/db/schema";

export const runtime = "nodejs";

/** Tandai semua item selesai/error sebagai pending agar diklasifikasi ulang dengan topik terbaru. */
export async function POST() {
  await ensureSchema();
  const a = await db.update(feedback).set({ status: "pending", error: null }).where(eq(feedback.status, "done")).returning({ id: feedback.id });
  const b = await db.update(feedback).set({ status: "pending", error: null }).where(eq(feedback.status, "error")).returning({ id: feedback.id });
  return NextResponse.json({ reset: a.length + b.length });
}
