import { createHash, randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { isRole, type Kind, type Role } from "@/lib/agents-rules";

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

/** The token is returned once; only its hash is stored. */
export async function createToken(name: string, role: Role, days: number) {
  const token = `fbo_${randomBytes(32).toString("base64url")}`;
  await db.execute(sql`INSERT INTO ops_token (name, role, token_hash, expires_at) VALUES (${name}, ${role}, ${hash(token)}, now() + make_interval(days => ${days}::int))`);
  return token;
}
export type Token = { id: number; name: string; role: string; created_at: string; expires_at: string; last_used: string | null; revoked_at: string | null; expired: boolean };
export const listTokens = async () => (await db.execute(sql`SELECT id, name, role, created_at, expires_at, last_used, revoked_at, expires_at <= now() AS expired FROM ops_token ORDER BY id DESC LIMIT 100`)).rows as unknown as Token[];
export const revokeToken = (id: number) => db.execute(sql`UPDATE ops_token SET revoked_at = now() WHERE id = ${id} AND revoked_at IS NULL`);

export type Agent = { id: number; name: string; role: Role };
/** The agent behind "Authorization: Bearer <token>", or null when it is unknown, expired or revoked. */
export async function agentFrom(req: Request): Promise<Agent | null> {
  const t = req.headers.get("authorization")?.match(/^Bearer\s+(fbo_[A-Za-z0-9_-]{43})$/)?.[1];
  if (!t) return null;
  const a = (await db.execute(sql`UPDATE ops_token SET last_used = now() WHERE token_hash = ${hash(t)} AND revoked_at IS NULL AND expires_at > now() RETURNING id, name, role`)).rows[0] as { id: number; name: string; role: string } | undefined;
  return a && isRole(a.role) ? { ...a, role: a.role } : null;
}

export type Proposal = { id: number; agent: string; kind: Kind; title: string; body: string; workspace_id: number | null; status: string; created_at: string; decided_at: string | null };
export const listProposals = async () => (await db.execute(sql`SELECT p.id, t.name AS agent, p.kind, p.title, p.body, p.workspace_id, p.status, p.created_at, p.decided_at
  FROM ops_proposal p JOIN ops_token t ON t.id = p.token_id ORDER BY (p.status = 'waiting') DESC, p.id DESC LIMIT 100`)).rows as unknown as Proposal[];
export const proposalsOf = async (tokenId: number) => (await db.execute(sql`SELECT id, kind, title, status, created_at, decided_at FROM ops_proposal WHERE token_id = ${tokenId} ORDER BY id DESC LIMIT 100`)).rows;

/** null when this agent already has 30 proposals waiting, so a looping agent cannot bury the queue. */
export async function propose(tokenId: number, kind: Kind, title: string, body: string, workspaceId: number | null) {
  const r = await db.execute(sql`INSERT INTO ops_proposal (token_id, kind, title, body, workspace_id)
    SELECT ${tokenId}, ${kind}, ${title}, ${body}, (SELECT id FROM workspace WHERE id = ${workspaceId}::int)
    WHERE (SELECT count(*) FROM ops_proposal WHERE token_id = ${tokenId} AND status = 'waiting') < 30 RETURNING id`);
  return (r.rows[0] as { id: number } | undefined)?.id ?? null;
}
export const decide = (id: number, status: "approved" | "rejected") => db.execute(sql`UPDATE ops_proposal SET status = ${status}, decided_at = now() WHERE id = ${id} AND status = 'waiting' RETURNING id`);
