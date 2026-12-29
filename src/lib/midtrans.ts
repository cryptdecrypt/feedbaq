import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { appBase, notifyOwner } from "@/lib/ops";
import { HOSTED } from "@/lib/plans";
import { CYCLES, PAID_PLANS, applyPurchase, idrPlan, isDowngrade, isPaidPlan, rupiah, type Cycle, type PaidPlan, type Prepaid } from "@/lib/midtrans-plans";
import { refundReferral, rewardFirstPayment } from "@/lib/referral-paid";

import { PRODUCTS, type Product } from "@/lib/products";

/**
 * One-time rupiah payments through Midtrans Snap, next to Paddle subscriptions. Off unless MIDTRANS_SERVER_KEY is set on a hosted install.
 * A paid order gives prepaid time for one product (product_plan.prepaid_plan / prepaid_until). A live Paddle subscription always wins over prepaid time.
 */
type Ex = Pick<typeof db, "execute">;
const serverKey = () => (process.env.MIDTRANS_SERVER_KEY ?? "").trim();
export const midtransEnv = () => (process.env.MIDTRANS_ENV === "production" ? "production" : "sandbox");
export const midtransReady = () => HOSTED && !!serverKey();
const host = (kind: "app" | "api") => `https://${kind}.${midtransEnv() === "production" ? "" : "sandbox."}midtrans.com`;
const authHeader = () => "Basic " + Buffer.from(serverKey() + ":").toString("base64");

const LIVE = sql`(paddle_sub_id IS NOT NULL AND COALESCE(paddle_status, '') IN ('active', 'trialing', 'past_due'))`;

export async function prepaidState(ex: Ex, ws: number, product: Product, lock = false): Promise<{ prepaid: Prepaid | null; paddleLive: boolean } | null> {
  // The workspace row is the lock: the product's own row may not exist yet.
  const w = await ex.execute(sql`SELECT 1 FROM workspace WHERE id = ${ws} ${lock ? sql`FOR NO KEY UPDATE` : sql``}`);
  if (!w.rows.length) return null;
  const r = (await ex.execute(sql`SELECT prepaid_plan AS plan, (extract(epoch FROM prepaid_until) * 1000)::float8 AS until, ${LIVE} AS live
    FROM product_plan WHERE workspace_id = ${ws} AND product = ${product}`)).rows[0] as { plan: string | null; until: number | null; live: boolean } | undefined;
  return { paddleLive: !!r?.live, prepaid: r && isPaidPlan(r.plan) && r.until && Number(r.until) > Date.now() ? { plan: r.plan, until: Number(r.until) } : null };
}

/** Keeps plan in line with prepaid time: back to it when a Paddle subscription ends, and to Free when the time is over. */
export async function syncPrepaid(ex: Ex = db) {
  await ex.execute(sql`UPDATE product_plan SET plan = prepaid_plan, pro_until = NULL WHERE prepaid_until > now() AND plan <> prepaid_plan AND NOT ${LIVE}`);
  await ex.execute(sql`UPDATE product_plan SET plan = CASE WHEN ${LIVE} THEN plan ELSE 'trial' END, prepaid_plan = NULL, prepaid_until = NULL WHERE prepaid_until <= now()`);
}

/** Creates the bill. The amount and the number of days always come from the server. */
export async function createCheckout(u: { id: number; workspaceId: number; email: string }, product: Product, plan: PaidPlan, cycle: Cycle, base: string): Promise<{ ok: true; url: string } | { ok: false; error: string; status: number }> {
  if (!midtransReady()) return { ok: false, error: "Rupiah payment is not available.", status: 503 };
  const st = await prepaidState(db, u.workspaceId, product);
  if (!st) return { ok: false, error: "Workspace not found.", status: 404 };
  if (st.paddleLive) return { ok: false, error: `${PRODUCTS[product].name} has an active subscription. Cancel it first, then pay in rupiah when it has ended.`, status: 409 };
  if (st.prepaid && isDowngrade(st.prepaid, plan, Date.now()))
    return { ok: false, error: `Your ${PAID_PLANS[st.prepaid.plan].name} plan is still running. You can choose ${PAID_PLANS[plan].name} when it ends.`, status: 409 };

  const p = idrPlan(product, plan), amount = p[cycle], id = "FB-" + randomBytes(12).toString("base64url");
  await db.execute(sql`INSERT INTO payment_order (id, workspace_id, user_id, product, plan, cycle, days, amount) VALUES (${id}, ${u.workspaceId}, ${u.id}, ${product}, ${plan}, ${cycle}, ${CYCLES[cycle].days}, ${amount})`);
  const res = await fetch(`${host("app")}/snap/v1/transactions`, {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: authHeader() }, signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      transaction_details: { order_id: id, gross_amount: amount },
      item_details: [{ id: `${product}-${plan}-${cycle}`, price: amount, quantity: 1, name: `${PRODUCTS[product].name} ${p.name} (${CYCLES[cycle].label})` }],
      customer_details: { email: u.email },
      credit_card: { secure: true }, // 3-D Secure is required for cards
      callbacks: { finish: `${base}/billing/midtrans?order_id=${id}` },
      expiry: { unit: "hours", duration: 24 },
    }),
  }).catch(() => null);
  const j = (await res?.json().catch(() => null)) as { redirect_url?: string } | null | undefined;
  if (!res?.ok || !j?.redirect_url) {
    console.error(`[midtrans] could not create a bill: HTTP ${res?.status ?? "no response"}`);
    await db.execute(sql`UPDATE payment_order SET status = 'failed' WHERE id = ${id} AND status = 'pending'`);
    return { ok: false, error: "Could not create the bill. Try again in a moment.", status: 502 };
  }
  return { ok: true, url: j.redirect_url };
}

/** Notification signature: sha512(order_id + status_code + gross_amount + server_key). */
export function validSignature(n: { order_id: string; status_code: string; gross_amount: string; signature_key: string }) {
  if (!serverKey()) return false;
  const want = Buffer.from(createHash("sha512").update(n.order_id + n.status_code + n.gross_amount + serverKey()).digest("hex")), given = Buffer.from(n.signature_key.toLowerCase());
  return want.length === given.length && timingSafeEqual(want, given);
}

type Order = { id: string; workspace_id: number | null; user_id: number | null; product: Product; plan: PaidPlan; cycle: Cycle; days: number; amount: number; status: string; hold_reason: string | null; applied_plan: string | null; applied_days: number | null; fulfilled_at: string | null };
type Remote = { order_id?: string; transaction_status?: string; fraud_status?: string; gross_amount?: string; currency?: string; payment_type?: string };

/**
 * Asks Midtrans for the current status of an order and applies it. Used by the webhook, the status page and the ops panel; the body of a
 * notification is never trusted for the status or the amount. The order row is locked, so repeated or parallel calls apply a payment once.
 */
export async function refreshOrder(id: string): Promise<{ ok: boolean; code: number }> {
  if (!midtransReady()) return { ok: false, code: 503 };
  const known = (await db.execute(sql`SELECT amount FROM payment_order WHERE id = ${id}`)).rows[0] as { amount: number } | undefined;
  if (!known) return { ok: false, code: 404 };
  const st = (await fetch(`${host("api")}/v2/${encodeURIComponent(id)}/status`, { headers: { Accept: "application/json", Authorization: authHeader() }, signal: AbortSignal.timeout(15_000) })
    .then((r) => r.json()).catch(() => null)) as Remote | null;
  if (!st?.transaction_status) return { ok: false, code: 502 }; // not started yet, or Midtrans is not reachable
  if (st.order_id !== id || (st.currency ?? "IDR") !== "IDR" || Number(st.gross_amount) !== known.amount) {
    console.error(`[midtrans] order ${id}: status does not match the bill`);
    return { ok: false, code: 400 };
  }
  const note = await db.transaction((tx) => applyStatus(tx, id, st));
  if (note) await notifyOwner(note[0], `${note[1]}\n${appBase()}/ops/orders`);
  return { ok: true, code: 200 };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
async function applyStatus(tx: Tx, id: string, st: Remote): Promise<[string, string] | null> {
  const o = (await tx.execute(sql`SELECT * FROM payment_order WHERE id = ${id} FOR UPDATE`)).rows[0] as Order | undefined;
  if (!o) return null;
  const ts = st.transaction_status, what = `Order ${o.id} (${PRODUCTS[o.product].name} ${o.plan}, ${o.days} days, ${rupiah(o.amount)})`;

  if (ts === "settlement" || (ts === "capture" && st.fraud_status === "accept")) {
    if (o.fulfilled_at || o.status === "refunded") return null; // repeated notification
    await tx.execute(sql`UPDATE payment_order SET status = 'paid', paid_at = COALESCE(paid_at, now()), pay_type = ${st.payment_type ?? null} WHERE id = ${id}`);
    const cur = o.workspace_id ? await prepaidState(tx, o.workspace_id, o.product, true) : null;
    const hold = !cur ? "The workspace was deleted before the payment arrived." : cur.paddleLive ? "That product has an active Paddle subscription." : null;
    if (hold || !cur || !o.workspace_id) {
      await tx.execute(sql`UPDATE payment_order SET hold_reason = ${hold} WHERE id = ${id}`);
      return o.hold_reason === hold ? null : ["Action needed: paid order is on hold", `${what} was paid but not activated. ${hold} Refund it, or solve the cause and retry it.`];
    }
    const next = applyPurchase(cur.prepaid, o.plan, o.days, Date.now(), o.product);
    const until = new Date(next.until).toISOString();
    await tx.execute(sql`INSERT INTO product_plan (workspace_id, product, plan, prepaid_plan, prepaid_until) VALUES (${o.workspace_id}, ${o.product}, ${next.plan}, ${next.plan}, ${until})
      ON CONFLICT (workspace_id, product) DO UPDATE SET plan = excluded.plan, prepaid_plan = excluded.plan, prepaid_until = excluded.prepaid_until, pro_until = NULL`);
    await tx.execute(sql`UPDATE payment_order SET fulfilled_at = now(), hold_reason = NULL, applied_plan = ${next.plan}, applied_days = ${next.days} WHERE id = ${id}`);
    await log(tx, o.workspace_id, next.plan, { event: "midtrans.paid", order: id, days: next.days });
    // A savepoint: a problem with the referral bonus must not undo the activation.
    await tx.transaction((t) => rewardFirstPayment(t, o.workspace_id!, "midtrans", id)).catch((e) => console.error(`[midtrans] referral bonus failed for ${id}: ${(e as Error).message}`));
    return ["Payment received", `${what} is paid and active.`];
  }

  if (ts === "partial_refund") return ["Action needed: partial refund", `${what} was partly refunded. The plan was NOT changed; review it by hand.`];
  // "cancel" on a paid order means the transaction was voided, so the money goes back to the buyer.
  if (ts === "refund" || ts === "chargeback" || (ts === "cancel" && o.status === "paid")) {
    if (o.status === "refunded") return null;
    await tx.execute(sql`UPDATE payment_order SET status = 'refunded' WHERE id = ${id}`);
    await refundReferral(tx, id);
    let done = "The plan was never activated, so nothing was taken back.";
    if (o.fulfilled_at) {
      const cur = o.workspace_id ? await prepaidState(tx, o.workspace_id, o.product, true) : null;
      if (!cur || !o.workspace_id) done = "The workspace no longer exists.";
      else if (!cur.prepaid) done = "The paid time was already over.";
      else if (cur.prepaid.plan !== o.applied_plan) done = "ACTION NEEDED: the workspace has changed plan since this order; adjust its prepaid time by hand.";
      else {
        await tx.execute(sql`UPDATE product_plan SET prepaid_until = GREATEST(now(), prepaid_until - make_interval(days => ${o.applied_days ?? o.days}::int)) WHERE workspace_id = ${o.workspace_id} AND product = ${o.product}`);
        await syncPrepaid(tx);
        await log(tx, o.workspace_id, o.plan, { event: "midtrans.refunded", order: id, days: o.applied_days });
        done = `${o.applied_days} days were taken back.`;
      }
    }
    return [`Order ${ts}`, `${what}: ${done}`];
  }

  const next = ts === "expire" ? "expired" : ts === "cancel" || ts === "deny" || ts === "failure" ? "failed" : "pending";
  await tx.execute(sql`UPDATE payment_order SET status = ${next} WHERE id = ${id} AND status NOT IN ('paid', 'refunded')`);
  return null;
}
const log = (ex: Ex, ws: number, plan: string, detail: object) =>
  ex.execute(sql`INSERT INTO audit_log (user_id, workspace_id, action, target, detail) VALUES (NULL, ${ws}, 'billing.plan', ${plan}, ${JSON.stringify(detail)}::jsonb)`);

export type OrderView = { id: string; product: Product; plan: PaidPlan; cycle: Cycle; amount: number; status: string; fulfilled_at: string | null; hold_reason: string | null; created_at: string };
export async function orderFor(ws: number, id: string): Promise<OrderView | undefined> {
  return (await db.execute(sql`SELECT id, product, plan, cycle, amount, status, fulfilled_at, hold_reason, created_at FROM payment_order WHERE id = ${id} AND workspace_id = ${ws}`)).rows[0] as OrderView | undefined;
}
export async function listOrders(): Promise<(OrderView & { workspace_id: number | null; pay_type: string | null })[]> {
  return (await db.execute(sql`SELECT id, workspace_id, product, plan, cycle, amount, status, pay_type, fulfilled_at, hold_reason, created_at FROM payment_order
    ORDER BY (hold_reason IS NOT NULL AND status = 'paid') DESC, created_at DESC LIMIT 200`)).rows as unknown as (OrderView & { workspace_id: number | null; pay_type: string | null })[];
}
/** Before a workspace is deleted: drop its old unpaid bills. Paid orders stay for bookkeeping without a link to the workspace or user (ON DELETE SET NULL). */
export async function dropUnpaidOrders(ws: number) {
  await db.execute(sql`DELETE FROM payment_order WHERE workspace_id = ${ws} AND paid_at IS NULL AND created_at < now() - interval '2 days'`);
}
