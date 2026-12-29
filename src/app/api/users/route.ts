import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { audit, guard, hashPassword } from "@/lib/auth";
import { issueToken } from "@/lib/account";
import { dashboardUrl, mailConfigured, sendMail } from "@/lib/mail";
import { teamLimit } from "@/lib/plan-limits";
import { HOSTED } from "@/lib/plans";
import { ensureBiz } from "@/lib/biz";

export const runtime = "nodejs";

export async function GET() {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  await ensureSchema();
  await ensureBiz();
  const branches = (await db.execute(sql`SELECT id, name, address, lat, lng, radius_m AS radius FROM biz_branch WHERE workspace_id = ${g.user.workspaceId} ORDER BY name`)).rows;
  const r = await db.execute(sql`SELECT id, email, name, role, created_at, job_title AS "jobTitle", phone, work_start AS "workStart", branch_id AS "branchId" FROM app_user WHERE workspace_id = ${g.user.workspaceId} ORDER BY id`);
  return NextResponse.json({ users: r.rows, me: g.user, branches, free: HOSTED && g.user.plans.crewora === "trial" });
}

const ROLES = z.enum(["admin", "editor", "viewer", "cashier", "staff"]);
const Body = z.object({
  name: z.string().trim().min(1).max(60),
  email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(10).max(200),
  role: ROLES,
});

export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Enter a name, a valid email, a password of at least 10 characters, and a role" }, { status: 400 });
  if (HOSTED) {
    const max = teamLimit(g.user.plans);
    const n = ((await db.execute(sql`SELECT count(*)::int AS n FROM app_user WHERE workspace_id = ${g.user.workspaceId}`)).rows[0] as { n: number }).n;
    if (n >= max) return NextResponse.json({ error: `Your plan has room for ${max} team members. Upgrade Crewora on the Billing page to add more.` }, { status: 402 });
  }
  const hash = await hashPassword(p.data.password);
  // With email available, the member confirms the address before the account works: an admin cannot claim someone else's.
  const needVerify = HOSTED && mailConfigured;
  const r = await db.execute(sql`INSERT INTO app_user (email, name, password_hash, role, workspace_id, email_verified) VALUES (${p.data.email}, ${p.data.name}, ${hash}, ${p.data.role}, ${g.user.workspaceId}, ${!needVerify})
    ON CONFLICT (email) DO NOTHING RETURNING id`);
  if (!r.rows[0]) return NextResponse.json({ error: "Email is already registered" }, { status: 409 });
  await audit(g.user.id, "user.created", p.data.email, { role: p.data.role });
  if (needVerify) {
    const t = await issueToken((r.rows[0] as { id: number }).id, "verify", 72);
    await sendMail(p.data.email, "You were added to a team on Feedbaq", `${g.user.email} added you to their Feedbaq workspace.\n\nConfirm your email to accept:\n${dashboardUrl(req)}/verify?token=${t}\n\nThe link is valid for 72 hours. Ask them for your password, or choose your own with "Forgot password".\nIf you do not know this person, ignore this email.`);
  }
  return NextResponse.json({ ok: true, invited: needVerify });
}

const Patch = z.object({ id: z.number().int(), role: ROLES.optional(), jobTitle: z.string().trim().max(60).optional(), phone: z.string().trim().max(30).optional(), workStart: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/).optional(), branchId: z.number().int().positive().nullable().optional() });

export async function PATCH(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  const p = Patch.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const { id, role, jobTitle, phone, workStart, branchId } = p.data;
  await ensureBiz();
  if (role && id === g.user.id) return NextResponse.json({ error: "You cannot change your own role" }, { status: 400 });
  const set = [sql`id = id`];
  if (role) set.push(sql`role = ${role}`);
  if (jobTitle !== undefined) set.push(sql`job_title = ${jobTitle || null}`);
  if (phone !== undefined) set.push(sql`phone = ${phone || null}`);
  if (workStart !== undefined) set.push(sql`work_start = ${workStart || null}`);
  // Only a branch of this workspace can be chosen.
  if (branchId !== undefined) set.push(sql`branch_id = (SELECT id FROM biz_branch WHERE id = ${branchId} AND workspace_id = ${g.user.workspaceId})`);
  await db.execute(sql`UPDATE app_user SET ${sql.join(set, sql`, `)} WHERE id = ${id} AND workspace_id = ${g.user.workspaceId}`);
  if (role) await audit(g.user.id, "user.role_changed", String(id), { role });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id === g.user.id) return NextResponse.json({ error: "You cannot remove yourself" }, { status: 400 });
  // Sessions go with the account; notes, sales and the audit log stay without the name.
  const r = await db.execute(sql`DELETE FROM app_user WHERE id = ${id} AND workspace_id = ${g.user.workspaceId} RETURNING email`);
  if (!r.rows[0]) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await audit(g.user.id, "user.removed", (r.rows[0] as { email: string }).email);
  return NextResponse.json({ ok: true });
}
