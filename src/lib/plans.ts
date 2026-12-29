import { sql } from "drizzle-orm";
import { db } from "@/db";
import { BIZ_LIMITS, DRAFT_LIMITS, REVIEW_LIMITS, type BizKind } from "@/lib/plan-limits";
import { plansOf, type Plans } from "@/lib/products";

/** The stored plan per product (query must alias workspace as w). Pass the result through plansOf. */
export const plansSql = sql`(SELECT json_object_agg(product, plan) FROM product_plan WHERE workspace_id = w.id)`;
export async function plansFor(ws: number): Promise<Plans> {
  const r = await db.execute(sql`SELECT ${plansSql} AS plans FROM workspace w WHERE w.id = ${ws}`);
  return plansOf((r.rows[0] as { plans?: Record<string, string> } | undefined)?.plans);
}

/** HOSTED=true turns on plan limits. Self-hosted installs are unlimited. */
export const HOSTED = process.env.HOSTED === "true";
const LIMITS: Record<string, number> = { ...REVIEW_LIMITS, trial: Number(process.env.TRIAL_LIMIT) || REVIEW_LIMITS.trial };
export const monthKey = () => new Date().toISOString().slice(0, 7);

export function monthlyLimit(plan: string): number | null {
  return HOSTED ? (LIMITS[plan] ?? LIMITS.trial) : null;
}
/** AI reply drafts per month. Every plan gets some, and higher plans never get fewer. Self-hosted installs are unlimited. */
export const draftLimit = (plan: string): number | null => (HOSTED ? (DRAFT_LIMITS[plan] ?? DRAFT_LIMITS.trial) : null);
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

/** null = unlimited (self-hosted). Unknown plans get the Free numbers. */
export const bizLimit = (plan: string, kind: BizKind): number | null => (HOSTED ? (BIZ_LIMITS[plan as keyof typeof BIZ_LIMITS] ?? BIZ_LIMITS.trial)[kind] : null);
export async function bizUsage(ws: number): Promise<Record<BizKind, number>> {
  const month = sql`(date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')`;
  return (await db.execute(sql`SELECT
    (SELECT count(*)::int FROM biz_sale WHERE workspace_id = ${ws} AND created_at >= ${month}) AS sales,
    (SELECT count(*)::int FROM biz_booking WHERE workspace_id = ${ws} AND source = 'app' AND created_at >= ${month}) AS bookings,
    (SELECT count(*)::int FROM biz_item WHERE workspace_id = ${ws}) AS items,
    (SELECT count(*)::int FROM biz_customer WHERE workspace_id = ${ws} AND source = 'app') AS customers`)).rows[0] as Record<BizKind, number>;
}
