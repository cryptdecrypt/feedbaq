import { randomBytes } from "node:crypto";
import { TransactionRollbackError, sql } from "drizzle-orm";
import { db } from "@/db";
import { PRODUCT_KEYS } from "@/lib/products";

/** Bonus decisions are a one-time balance on top of the monthly plan limit. They are spent only after the monthly limit is used. */
export const REFERRAL_BONUS = 200;
export const REFERRAL_MAX = 10;

type Row = Record<string, unknown>;
const one = (r: { rows: unknown[] }) => r.rows[0] as Row | undefined;
export const normCode = (c: string) => c.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 40);

export async function getBonus(ws: number): Promise<number> {
  return Number(one(await db.execute(sql`SELECT bonus_credits AS b FROM workspace WHERE id = ${ws}`))?.b ?? 0);
}
export async function addBonus(ws: number, n: number) {
  await db.execute(sql`UPDATE workspace SET bonus_credits = bonus_credits + ${n} WHERE id = ${ws}`);
}
/** Spends n bonus decisions atomically. False if the balance is too low. */
export async function takeBonus(ws: number, n = 1): Promise<boolean> {
  const r = await db.execute(sql`UPDATE workspace SET bonus_credits = bonus_credits - ${n} WHERE id = ${ws} AND bonus_credits >= ${n} RETURNING id`);
  return r.rows.length > 0;
}

/** Redeems a promo code once per workspace. Same generic error for unknown, expired, used-up and already-used codes. */
export async function redeemPromo(ws: number, raw: string): Promise<{ ok: true; bonus: number; proDays: number } | { ok: false }> {
  const code = normCode(raw);
  if (!code) return { ok: false };
  // One transaction: a failure part-way must not use up the code without giving the reward.
  return db.transaction(async (tx) => {
    const claim = await tx.execute(sql`INSERT INTO promo_redemption (workspace_id, code) VALUES (${ws}, ${code}) ON CONFLICT DO NOTHING RETURNING code`);
    if (claim.rows.length === 0) return { ok: false as const };
    const p = one(await tx.execute(sql`UPDATE promo SET uses = uses + 1 WHERE code = ${code}
      AND (max_uses IS NULL OR uses < max_uses) AND (expires_at IS NULL OR expires_at > now()) RETURNING bonus, pro_days`));
    const bonus = Number(p?.bonus ?? 0), proDays = Number(p?.pro_days ?? 0);
    // A Pro trial never replaces a paid plan; it ends by itself (see runDueSources).
    // Every product that is still on Free gets Pro for the period.
    const pro = proDays > 0 ? (await tx.execute(sql`INSERT INTO product_plan (workspace_id, product, plan, pro_until)
      SELECT ${ws}, p, 'pro', now() + (${proDays} || ' days')::interval FROM unnest(ARRAY[${sql.join(PRODUCT_KEYS.map((k) => sql`${k}`), sql`, `)}]) AS p
      ON CONFLICT (workspace_id, product) DO UPDATE SET plan = 'pro', pro_until = excluded.pro_until
      WHERE product_plan.paddle_sub_id IS NULL AND product_plan.plan = 'trial' RETURNING product`)).rows.length > 0 : false;
    if (!p || (bonus <= 0 && !pro)) tx.rollback();
    if (bonus > 0) await tx.execute(sql`UPDATE workspace SET bonus_credits = bonus_credits + ${bonus} WHERE id = ${ws}`);
    return { ok: true as const, bonus, proDays: pro ? proDays : 0 };
  }).catch((e) => { if (e instanceof TransactionRollbackError) return { ok: false as const }; throw e; });
}

/** The workspace's invite code, created on first use. */
export async function referralCodeFor(ws: number): Promise<string> {
  const cur = one(await db.execute(sql`SELECT referral_code AS c FROM workspace WHERE id = ${ws}`))?.c as string | null | undefined;
  if (cur) return cur;
  for (let i = 0; i < 5; i++) {
    const code = randomBytes(5).toString("hex").toUpperCase().slice(0, 8);
    const r = await db.execute(sql`UPDATE workspace SET referral_code = ${code} WHERE id = ${ws} AND referral_code IS NULL RETURNING referral_code`).catch(() => null);
    if (r?.rows.length) return code;
    const again = one(await db.execute(sql`SELECT referral_code AS c FROM workspace WHERE id = ${ws}`))?.c as string | null | undefined;
    if (again) return again;
  }
  throw new Error("Could not create invite code");
}
export async function referralStats(ws: number) {
  const r = one(await db.execute(sql`SELECT referral_count AS n FROM workspace WHERE id = ${ws}`));
  return { rewarded: Number(r?.n ?? 0), max: REFERRAL_MAX, bonusEach: REFERRAL_BONUS };
}

export async function registerReferral(newWs: number, raw: string) {
  const code = normCode(raw);
  if (!code) return;
  await db.execute(sql`UPDATE workspace SET referred_by = (SELECT id FROM workspace WHERE referral_code = ${code} AND id <> ${newWs})
    WHERE id = ${newWs} AND referred_by IS NULL`);
}

/** Called after a workspace's first successful classification: both sides get the bonus once (referrer capped). */
export async function maybeRewardReferral(ws: number) {
  const r = one(await db.execute(sql`UPDATE workspace SET referral_rewarded = true WHERE id = ${ws} AND referred_by IS NOT NULL AND NOT referral_rewarded RETURNING referred_by`));
  if (!r) return;
  await addBonus(ws, REFERRAL_BONUS);
  await db.execute(sql`UPDATE workspace SET bonus_credits = bonus_credits + ${REFERRAL_BONUS}, referral_count = referral_count + 1
    WHERE id = ${Number(r.referred_by)} AND referral_count < ${REFERRAL_MAX}`);
}
