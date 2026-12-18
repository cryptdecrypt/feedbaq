import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { audit, clearTries, createSession, isHttps, rateLimited, verifyPassword } from "@/lib/auth";

export const runtime = "nodejs";
const Body = z.object({ email: z.string().trim().toLowerCase().max(120), password: z.string().max(200) });
const DUMMY = "scrypt$00000000000000000000000000000000$" + "0".repeat(128);

export async function POST(req: Request) {
  await ensureSchema();
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Wrong email or password" }, { status: 400 });
  const key = `${req.headers.get("x-forwarded-for") ?? "local"}|${p.data.email}`;
  if (rateLimited(key)) return NextResponse.json({ error: "Too many attempts, try again later" }, { status: 429 });
  const r = await db.execute(sql`SELECT id, password_hash, email_verified FROM app_user WHERE email = ${p.data.email}`);
  const u = r.rows[0] as { id: number; password_hash: string; email_verified: boolean } | undefined;
  const ok = await verifyPassword(p.data.password, u?.password_hash ?? DUMMY); // waktu konstan terhadap email yang tidak ada
  if (!u || !ok) return NextResponse.json({ error: "Wrong email or password" }, { status: 401 });
  if (!u.email_verified) return NextResponse.json({ error: "Confirm your email first. Check your inbox for the link." }, { status: 403 });
  clearTries(key);
  await createSession(u.id, isHttps(req));
  await audit(u.id, "auth.login");
  return NextResponse.json({ ok: true });
}
