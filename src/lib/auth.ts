import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

import { planKey } from "@/lib/plans";
export type Role = "admin" | "editor" | "viewer";
export type User = { id: number; email: string; name: string; role: Role; workspaceId: number; plan: string };
const RANK: Record<Role, number> = { viewer: 1, editor: 2, admin: 3 };
export const COOKIE = "rp_session";
const SESSION_DAYS = 14;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const h = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("hex")}$${h.toString("hex")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, saltHex, hashHex] = stored.split("$");
  if (alg !== "scrypt" || !saltHex || !hashHex) return false;
  const h = await scrypt(pw, Buffer.from(saltHex, "hex"), 64);
  const want = Buffer.from(hashHex, "hex");
  return h.length === want.length && timingSafeEqual(h, want);
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: number, secure: boolean) {
  const token = randomBytes(32).toString("hex");
  await db.execute(sql`INSERT INTO session (token_hash, user_id, expires_at) VALUES (${sha(token)}, ${userId}, now() + ${`${SESSION_DAYS} days`}::interval)`);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: SESSION_DAYS * 86400, ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}) });
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await db.execute(sql`DELETE FROM session WHERE token_hash = ${sha(t)}`);
  jar.delete(COOKIE);
  // The cookie may be host-only (older sessions) or shared across subdomains; clear both.
  if (process.env.COOKIE_DOMAIN) jar.set(COOKIE, "", { path: "/", maxAge: 0, domain: process.env.COOKIE_DOMAIN });
}

export async function currentUser(): Promise<User | null> {
  await ensureSchema();
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const r = await db.execute(sql`SELECT u.id, u.email, u.name, u.role, u.workspace_id AS "workspaceId", ${planKey} AS plan FROM session s JOIN app_user u ON u.id = s.user_id
    JOIN workspace w ON w.id = u.workspace_id WHERE s.token_hash = ${sha(t)} AND s.expires_at > now()`);
  return (r.rows[0] as User | undefined) ?? null;
}

/** Cookie "secure" hanya jika diakses lewat https (di belakang proxy: x-forwarded-proto). */
export const isHttps = (req: Request) => (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "")) === "https";

/** Pelindung route: peran minimum + pemeriksaan Origin untuk request yang mengubah data. */
export async function guard(min: Role, req?: Request): Promise<{ user: User } | { res: NextResponse }> {
  if (req && !["GET", "HEAD"].includes(req.method)) {
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) return { res: NextResponse.json({ error: "Invalid origin" }, { status: 403 }) };
  }
  const user = await currentUser();
  if (!user) return { res: NextResponse.json({ error: "Not signed in" }, { status: 401 }) };
  // A workspace whose free Pro period ended is suspended until it picks a plan: read-only apart from billing, account, bug reports, the operator panel and data export/deletion.
  if (user.plan === "suspended" && req && !["GET", "HEAD"].includes(req.method) && !/^\/api\/(billing|auth|data|promo|paddle|account|bugs|ops)/.test(new URL(req.url).pathname))
    return { res: NextResponse.json({ error: "Your free Pro period has ended. Choose a plan on the Billing page to continue." }, { status: 402 }) };
  if (RANK[user.role] < RANK[min]) return { res: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { user };
}

export async function audit(userId: number | null, action: string, target?: string, detail?: object) {
  await db.execute(sql`INSERT INTO audit_log (user_id, workspace_id, action, target, detail)
    VALUES (${userId}, (SELECT workspace_id FROM app_user WHERE id = ${userId}), ${action}, ${target ?? null}, ${detail ? JSON.stringify(detail) : null}::jsonb)`);
}

// Pembatas percobaan login sederhana (dalam memori, per proses): 8 percobaan / 10 menit per IP+email.
const tries = new Map<string, { n: number; reset: number }>();
export function rateLimited(key: string) {
  const now = Date.now();
  if (tries.size > 10_000) for (const [k, v] of tries) if (v.reset < now) tries.delete(k);
  const e = tries.get(key);
  if (!e || e.reset < now) { tries.set(key, { n: 1, reset: now + 600_000 }); return false; }
  e.n++;
  return e.n > 8;
}
export const clearTries = (key: string) => tries.delete(key);
