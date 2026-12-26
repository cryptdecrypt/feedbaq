import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { audit, hashPassword } from "@/lib/auth";
import { consumeToken } from "@/lib/account";

export const runtime = "nodejs";

export async function POST(req: Request) {
  await ensureSchema();
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const p = z.object({ token: z.string().min(20).max(100), password: z.string().min(10).max(200) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Use a password of at least 10 characters" }, { status: 400 });
  const uid = await consumeToken(p.data.token, "reset");
  if (!uid) return NextResponse.json({ error: "This link is invalid or has expired" }, { status: 400 });
  await db.execute(sql`UPDATE app_user SET password_hash = ${await hashPassword(p.data.password)}, email_verified = true WHERE id = ${uid}`);
  await db.execute(sql`DELETE FROM session WHERE user_id = ${uid}`); // sign out everywhere
  await audit(uid, "auth.password_reset");
  return NextResponse.json({ ok: true });
}
