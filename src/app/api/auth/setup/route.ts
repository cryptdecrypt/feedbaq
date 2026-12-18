import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { audit, createSession, hashPassword, isHttps } from "@/lib/auth";

export const runtime = "nodejs";
const Body = z.object({ name: z.string().trim().min(1).max(60), email: z.string().trim().toLowerCase().email().max(120), password: z.string().min(10).max(200) });

/** Membuat admin pertama. Hanya berhasil jika belum ada pengguna sama sekali. */
export async function POST(req: Request) {
  await ensureSchema();
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Enter a name, a valid email, and a password of at least 10 characters" }, { status: 400 });
  const hash = await hashPassword(p.data.password);
  const r = await db.execute(sql`INSERT INTO app_user (email, name, password_hash, role)
    SELECT ${p.data.email}, ${p.data.name}, ${hash}, 'admin' WHERE NOT EXISTS (SELECT 1 FROM app_user) RETURNING id`);
  const row = r.rows[0] as { id: number } | undefined;
  if (!row) return NextResponse.json({ error: "Setup is already done" }, { status: 409 });
  await createSession(row.id, isHttps(req));
  await audit(row.id, "setup.admin_created", p.data.email);
  return NextResponse.json({ ok: true });
}
