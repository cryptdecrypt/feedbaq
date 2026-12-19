import { sql } from "drizzle-orm";
import { db } from "@/db";

/** HOSTED=true turns on plan limits. Self-hosted installs are unlimited. */
export const HOSTED = process.env.HOSTED === "true";
const LIMITS: Record<string, number> = { trial: Number(process.env.TRIAL_LIMIT) || 200, starter: 2000, pro: 15000, business: 50000 };
export const monthKey = () => new Date().toISOString().slice(0, 7);

export function monthlyLimit(plan: string): number | null {
  return HOSTED ? (LIMITS[plan] ?? LIMITS.trial) : null;
}
/** AI reply drafts are part of Pro and above (and the trial, so people can try them). */
export const canDraft = (plan: string) => !HOSTED || plan !== "starter";

export async function usedThisMonth(ws: number): Promise<number> {
  const r = await db.execute(sql`SELECT classified FROM usage WHERE workspace_id = ${ws} AND month = ${monthKey()}`);
  return (r.rows[0] as { classified: number } | undefined)?.classified ?? 0;
}
export async function addUsage(ws: number, n = 1) {
  await db.execute(sql`INSERT INTO usage (workspace_id, month, classified) VALUES (${ws}, ${monthKey()}, ${n})
    ON CONFLICT (workspace_id, month) DO UPDATE SET classified = usage.classified + ${n}`);
}
