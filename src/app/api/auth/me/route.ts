import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { currentUser } from "@/lib/auth";
import { signupOpen } from "@/lib/account";
import { googleConfigured } from "@/lib/google";
import { isOps } from "@/lib/ops";
import { HOSTED } from "@/lib/plans";

export const runtime = "nodejs";

export async function GET() {
  await ensureSchema();
  const user = await currentUser();
  if (user) return NextResponse.json({ user, hosted: HOSTED, ops: isOps(user) });
  const r = await db.execute(sql`SELECT count(*)::int AS n FROM app_user`);
  return NextResponse.json({ user: null, needsSetup: (r.rows[0] as { n: number }).n === 0, signupOpen: signupOpen(), google: googleConfigured() }, { status: 401 });
}
