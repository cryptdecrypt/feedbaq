import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { audit, guard, hashPassword, rateLimited, verifyPassword } from "@/lib/auth";

export const runtime = "nodejs";

/** The signed-in user's own profile and workspace. Any role can read and edit their own profile; only admins rename the workspace. */
export async function GET() {
  const g = await guard("viewer", undefined, ["cashier", "staff"]);
  if ("res" in g) return g.res;
  await ensureSchema();
  const w = (await db.execute(sql`SELECT name, plan, created_at FROM workspace WHERE id = ${g.user.workspaceId}`)).rows[0] as { name: string; plan: string; created_at: string } | undefined;
  const u = (await db.execute(sql`SELECT (password_hash IS NOT NULL AND password_hash <> '') AS has_password FROM app_user WHERE id = ${g.user.id}`)).rows[0] as { has_password: boolean } | undefined;
  return NextResponse.json({
    user: { name: g.user.name, email: g.user.email, role: g.user.role, hasPassword: Boolean(u?.has_password) },
    workspace: { name: w?.name ?? "", plan: w?.plan ?? "", createdAt: w?.created_at ?? null },
  });
}

const Patch = z.object({ name: z.string().trim().min(1, "Enter your name.").max(60).optional(), workspaceName: z.string().trim().min(1, "Enter a workspace name.").max(60).optional() })
  .refine((b) => b.name != null || b.workspaceName != null, "Nothing to change.");

export async function PATCH(req: Request) {
  const g = await guard("viewer", req, ["cashier", "staff"]);
  if ("res" in g) return g.res;
  const p = Patch.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  if (p.data.workspaceName != null) {
    if (g.user.role !== "admin") return NextResponse.json({ error: "Only admins can rename the workspace." }, { status: 403 });
    await db.execute(sql`UPDATE workspace SET name = ${p.data.workspaceName} WHERE id = ${g.user.workspaceId}`);
    await audit(g.user.id, "workspace.renamed", p.data.workspaceName);
  }
  if (p.data.name != null) await db.execute(sql`UPDATE app_user SET name = ${p.data.name} WHERE id = ${g.user.id}`);
  return NextResponse.json({ ok: true });
}

const Pw = z.object({ currentPassword: z.string().min(1, "Enter your current password.").max(200), newPassword: z.string().min(10, "Use at least 10 characters for the new password.").max(200) });

/** Change password: needs the current one. Accounts created with Google only have no password; they set one through "Forgot password". */
export async function POST(req: Request) {
  const g = await guard("viewer", req, ["cashier", "staff"]);
  if ("res" in g) return g.res;
  if (rateLimited(`pw|${g.user.id}`)) return NextResponse.json({ error: "Too many attempts, try again later." }, { status: 429 });
  const p = Pw.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  const r = (await db.execute(sql`SELECT password_hash FROM app_user WHERE id = ${g.user.id}`)).rows[0] as { password_hash: string | null } | undefined;
  if (!r?.password_hash) return NextResponse.json({ error: "This account signs in with Google and has no password. Use \"Forgot password\" on the sign-in page to set one." }, { status: 400 });
  if (!(await verifyPassword(p.data.currentPassword, r.password_hash))) return NextResponse.json({ error: "Your current password is not correct." }, { status: 400 });
  if (p.data.currentPassword === p.data.newPassword) return NextResponse.json({ error: "Choose a password different from the current one." }, { status: 400 });
  await db.execute(sql`UPDATE app_user SET password_hash = ${await hashPassword(p.data.newPassword)} WHERE id = ${g.user.id}`);
  await audit(g.user.id, "password.changed");
  return NextResponse.json({ ok: true });
}
