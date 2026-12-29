import { sql } from "drizzle-orm";
import { db } from "@/db";
import { REFERRAL_PAID } from "@/lib/rewards";

type Ex = Pick<typeof db, "execute">;

/** Same mailbox behind different spellings (plus tags, Gmail dots). */
const mailbox = (email: string) => {
  const [l, d] = email.trim().toLowerCase().split("@");
  const domain = d === "googlemail.com" ? "gmail.com" : d;
  const local = (l ?? "").split("+")[0];
  return `${domain === "gmail.com" ? local.replace(/\./g, "") : local}@${domain}`;
};

/**
 * First payment of an invited workspace: it gets its bonus now, the referrer waits for the refund window (settleReferrals).
 * Idempotent: one reward per invited workspace. Midtrans calls this inside the transaction that activates the order.
 */
export async function rewardFirstPayment(ex: Ex, ws: number, source: "midtrans" | "paddle", orderId: string | null) {
  const w = (await ex.execute(sql`SELECT w.referred_by, EXISTS (SELECT 1 FROM product_plan p WHERE p.workspace_id = w.id AND p.paddle_sub_id IS NOT NULL) AS card FROM workspace w JOIN workspace r ON r.id = w.referred_by WHERE w.id = ${ws}`)).rows[0] as { referred_by: number; card: boolean } | undefined;
  if (!w) return;
  const earlier = await ex.execute(sql`SELECT 1 FROM payment_order WHERE workspace_id = ${ws} AND fulfilled_at IS NOT NULL AND id <> ${orderId ?? ""} LIMIT 1`);
  if (earlier.rows.length || (source === "midtrans" && w.card)) return;
  const users = (await ex.execute(sql`SELECT workspace_id, email FROM app_user WHERE workspace_id IN (${ws}, ${w.referred_by})`)).rows as { workspace_id: number; email: string }[];
  const mine = new Set(users.filter((u) => u.workspace_id === ws).map((u) => mailbox(u.email)));
  if (users.some((u) => u.workspace_id !== ws && mine.has(mailbox(u.email)))) return; // the same person on both sides
  const r = await ex.execute(sql`INSERT INTO referral_reward (invitee_ws, referrer_ws, source, order_id, invitee_bonus, eligible_at)
    VALUES (${ws}, ${w.referred_by}, ${source}, ${orderId}, ${REFERRAL_PAID.inviteeBonus}, now() + make_interval(days => ${REFERRAL_PAID.holdDays}::int))
    ON CONFLICT (invitee_ws) DO NOTHING RETURNING id`);
  if (r.rows.length) await ex.execute(sql`UPDATE workspace SET bonus_credits = bonus_credits + ${REFERRAL_PAID.inviteeBonus} WHERE id = ${ws}`);
}

/** Pays referrers whose waiting time is over, if the payment still stands. Called by the scheduler. */
export async function settleReferrals() {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('referral_settle'))`); // the yearly limit is counted by one run at a time
    const due = (await tx.execute(sql`SELECT r.id, r.referrer_ws, r.source, o.status AS order_status,
      EXISTS (SELECT 1 FROM product_plan p WHERE p.workspace_id = r.invitee_ws AND p.paddle_status = 'active') AS active FROM referral_reward r
      LEFT JOIN payment_order o ON o.id = r.order_id 
      WHERE r.status = 'waiting' AND r.eligible_at <= now() ORDER BY r.id LIMIT 50 FOR UPDATE OF r`)).rows as { id: number; referrer_ws: number; source: string; order_status: string | null; active: boolean }[];
    for (const d of due) {
      const stands = d.source === "midtrans" ? d.order_status === "paid" : d.active;
      if (!stands) { await tx.execute(sql`UPDATE referral_reward SET status = 'cancelled' WHERE id = ${d.id}`); continue; }
      const n = (await tx.execute(sql`SELECT count(*)::int AS n FROM referral_reward WHERE referrer_ws = ${d.referrer_ws} AND status = 'granted' AND referrer_bonus > 0 AND granted_at > now() - interval '365 days'`)).rows[0] as { n: number };
      const bonus = n.n < REFERRAL_PAID.yearMax ? REFERRAL_PAID.referrerBonus : 0;
      await tx.execute(sql`UPDATE referral_reward SET status = 'granted', referrer_bonus = ${bonus}, granted_at = now() WHERE id = ${d.id}`);
      if (bonus) await tx.execute(sql`UPDATE workspace SET bonus_credits = bonus_credits + ${bonus} WHERE id = ${d.referrer_ws}`);
    }
  });
}

/** A fully refunded order cancels its referral rewards and takes back what is left of them. */
export async function refundReferral(ex: Ex, orderId: string) {
  const r = (await ex.execute(sql`UPDATE referral_reward SET status = 'cancelled' WHERE order_id = ${orderId} AND status <> 'cancelled'
    RETURNING invitee_ws, referrer_ws, invitee_bonus, referrer_bonus`)).rows[0] as { invitee_ws: number | null; referrer_ws: number; invitee_bonus: number; referrer_bonus: number } | undefined;
  if (!r) return;
  if (r.invitee_ws) await ex.execute(sql`UPDATE workspace SET bonus_credits = GREATEST(0, bonus_credits - ${r.invitee_bonus}) WHERE id = ${r.invitee_ws}`);
  if (r.referrer_bonus) await ex.execute(sql`UPDATE workspace SET bonus_credits = GREATEST(0, bonus_credits - ${r.referrer_bonus}) WHERE id = ${r.referrer_ws}`);
}

export async function paidReferralStats(ws: number) {
  const r = (await db.execute(sql`SELECT count(*) FILTER (WHERE status = 'waiting')::int AS waiting, count(*) FILTER (WHERE status = 'granted')::int AS granted
    FROM referral_reward WHERE referrer_ws = ${ws}`)).rows[0] as { waiting: number; granted: number };
  return { ...r, ...REFERRAL_PAID };
}
