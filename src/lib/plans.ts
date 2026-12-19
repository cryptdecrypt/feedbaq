import { sql } from "drizzle-orm";
import { db } from "@/db";

/** HOSTED=true turns on plan limits. Self-hosted installs are unlimited. */
export const HOSTED = process.env.HOSTED === "true";
const LIMITS: Record<string, number> = { trial: Number(process.env.TRIAL_LIMIT) || 200, starter: 2000, pro: 15000, business: 50000 };
export const SUSPENDED = "suspended";
export const monthKey = () => new Date().toISOString().slice(0, 7);

export function monthlyLimit(plan: string): number | null {
  if (plan === SUSPENDED) return 0;
  return HOSTED ? (LIMITS[plan] ?? LIMITS.trial) : null;
}
/** AI reply drafts per month. Every plan gets some, and higher plans never get fewer. Self-hosted installs are unlimited. */
const DRAFT_LIMITS: Record<string, number> = { trial: 10, starter: 100, pro: 1000, business: 5000 };
export const draftLimit = (plan: string): number | null => (plan === SUSPENDED ? 0 : HOSTED ? (DRAFT_LIMITS[plan] ?? DRAFT_LIMITS.trial) : null);
export async function usedDrafts(ws: number): Promise<number> {
  const r = await db.execute(sql`SELECT drafts FROM usage WHERE workspace_id = ${ws} AND month = ${monthKey()}`);
  return (r.rows[0] as { drafts: number } | undefined)?.drafts ?? 0;
}
export async function addDraft(ws: number) {
  await db.execute(sql`INSERT INTO usage (workspace_id, month, classified, drafts) VALUES (${ws}, ${monthKey()}, 0, 1)
    ON CONFLICT (workspace_id, month) DO UPDATE SET drafts = usage.drafts + 1`);
}

export async function usedThisMonth(ws: number): Promise<number> {
  const r = await db.execute(sql`SELECT classified FROM usage WHERE workspace_id = ${ws} AND month = ${monthKey()}`);
  return (r.rows[0] as { classified: number } | undefined)?.classified ?? 0;
}
export async function addUsage(ws: number, n = 1) {
  await db.execute(sql`INSERT INTO usage (workspace_id, month, classified) VALUES (${ws}, ${monthKey()}, ${n})
    ON CONFLICT (workspace_id, month) DO UPDATE SET classified = usage.classified + ${n}`);
}
