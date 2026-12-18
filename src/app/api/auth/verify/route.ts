import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { audit } from "@/lib/auth";
import { consumeToken } from "@/lib/account";

export const runtime = "nodejs";

export async function POST(req: Request) {
  await ensureSchema();
  const p = z.object({ token: z.string().min(20).max(100) }).safeParse(await req.json().catch(() => null));
  const uid = p.success ? await consumeToken(p.data.token, "verify") : null;
  if (!uid) return NextResponse.json({ error: "This link is invalid or has expired" }, { status: 400 });
  await db.execute(sql`UPDATE app_user SET email_verified = true WHERE id = ${uid}`);
  await audit(uid, "auth.email_verified");
  return NextResponse.json({ ok: true });
}
