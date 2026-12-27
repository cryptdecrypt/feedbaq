import { randomBytes, createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { HOSTED } from "./plans";
import { hashPassword } from "./auth";
import { redeemPromo, registerReferral } from "./promo";

export const signupOpen = () => process.env.ALLOW_SIGNUP === "true";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** A team member added by an admin who has not confirmed the address yet. Not the workspace's first user. */
export async function pendingInvite(email: string): Promise<number | null> {
  const r = await db.execute(sql`SELECT u.id FROM app_user u WHERE u.email = ${email} AND NOT u.email_verified
    AND EXISTS (SELECT 1 FROM app_user o WHERE o.workspace_id = u.workspace_id AND o.id < u.id)`);
  return (r.rows[0] as { id: number } | undefined)?.id ?? null;
}

/** Creates a workspace with its first admin. Returns the user id, or null if the email is taken. */
export async function createAccount(a: { name: string; email: string; password: string; workspace?: string; verified: boolean; ref?: string; promo?: string; src?: string }) {
  const hash = await hashPassword(a.password);
  // The owner of an address signing up beats an unconfirmed invitation to it.
  const invite = await pendingInvite(a.email);
  if (invite) await db.execute(sql`DELETE FROM app_user WHERE id = ${invite}`);
  const taken = await db.execute(sql`SELECT 1 FROM app_user WHERE email = ${a.email}`);
  if (taken.rows[0]) return null;
  const ws = await db.execute(sql`INSERT INTO workspace (name, plan) VALUES (${a.workspace?.trim() || "My workspace"}, ${HOSTED ? "trial" : "free"}) RETURNING id`);
  const wsId = (ws.rows[0] as { id: number }).id;
  if (a.src) await db.execute(sql`UPDATE workspace SET signup_source = ${a.src.slice(0, 80)} WHERE id = ${wsId}`);
  const u = await db.execute(sql`INSERT INTO app_user (email, name, password_hash, role, workspace_id, email_verified)
    VALUES (${a.email}, ${a.name}, ${hash}, 'admin', ${wsId}, ${a.verified}) ON CONFLICT (email) DO NOTHING RETURNING id`);
  const row = u.rows[0] as { id: number } | undefined;
  if (!row) { await db.execute(sql`DELETE FROM workspace WHERE id = ${wsId}`); return null; }
  if (HOSTED) {
    if (a.ref) await registerReferral(wsId, a.ref).catch(() => {});
    if (a.promo) await redeemPromo(wsId, a.promo).catch(() => {});
  }
  return row.id;
}

/** One-time token for email verification or password reset. Only a hash is stored. */
export async function issueToken(userId: number, kind: "verify" | "reset", hours: number) {
  const token = randomBytes(32).toString("hex");
  await db.execute(sql`DELETE FROM auth_token WHERE user_id = ${userId} AND kind = ${kind}`);
  await db.execute(sql`INSERT INTO auth_token (token_hash, user_id, kind, expires_at) VALUES (${sha(token)}, ${userId}, ${kind}, now() + ${`${hours} hours`}::interval)`);
  return token;
}

/** Consumes a token (single use). Returns the user id or null. */
export async function consumeToken(token: string, kind: "verify" | "reset") {
  const r = await db.execute(sql`DELETE FROM auth_token WHERE token_hash = ${sha(token)} AND kind = ${kind} AND expires_at > now() RETURNING user_id`);
  return (r.rows[0] as { user_id: number } | undefined)?.user_id ?? null;
}
