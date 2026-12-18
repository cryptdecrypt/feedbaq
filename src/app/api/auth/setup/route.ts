import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { audit, createSession, isHttps } from "@/lib/auth";
import { createAccount } from "@/lib/account";

export const runtime = "nodejs";
const Body = z.object({ name: z.string().trim().min(1).max(60), email: z.string().trim().toLowerCase().email().max(120), password: z.string().min(10).max(200) });

/** Creates the first admin and workspace. Only works while there are no users at all. */
export async function POST(req: Request) {
  await ensureSchema();
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Enter a name, a valid email, and a password of at least 10 characters" }, { status: 400 });
  const n = (await db.execute(sql`SELECT count(*)::int AS n FROM app_user`)).rows[0] as { n: number };
  if (n.n > 0) return NextResponse.json({ error: "Setup is already done" }, { status: 409 });
  const id = await createAccount({ ...p.data, verified: true });
  if (!id) return NextResponse.json({ error: "Setup is already done" }, { status: 409 });
  await createSession(id, isHttps(req));
  await audit(id, "setup.admin_created", p.data.email);
  return NextResponse.json({ ok: true });
}
