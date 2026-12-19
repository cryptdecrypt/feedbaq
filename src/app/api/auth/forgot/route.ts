import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { rateLimited } from "@/lib/auth";
import { issueToken } from "@/lib/account";
import { dashboardUrl, mailConfigured, sendMail } from "@/lib/mail";

export const runtime = "nodejs";

/** Always answers the same way, so it cannot be used to find out which emails are registered. */
export async function POST(req: Request) {
  await ensureSchema();
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const p = z.object({ email: z.string().trim().toLowerCase().email().max(120) }).safeParse(await req.json().catch(() => null));
  const reply = NextResponse.json({ ok: true });
  if (!p.success || rateLimited(`forgot|${req.headers.get("x-forwarded-for") ?? "local"}|${p.data.email}`)) return reply;
  const u = (await db.execute(sql`SELECT id FROM app_user WHERE email = ${p.data.email}`)).rows[0] as { id: number } | undefined;
  if (!u) return reply;
  const link = `${dashboardUrl(req)}/reset?token=${await issueToken(u.id, "reset", 1)}`;
  const sent = await sendMail(p.data.email, "Reset your Feedbaq password", `Use this link to choose a new password (valid for 1 hour):\n${link}\n\nIf you did not ask for this, ignore this email.`);
  if (sent) console.log(`[password reset] email sent for user ${u.id}`);
  if (!sent && !mailConfigured) console.log(`[password reset] email is not configured, link for ${p.data.email}: ${link}`); // self-host: admin can read it from the server log
  return reply;
}
