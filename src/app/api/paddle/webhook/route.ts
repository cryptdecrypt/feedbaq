import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { planForPrice, verifySignature, workspaceSig } from "@/lib/paddle";
import { notifyOwner } from "@/lib/ops";
import { rewardFirstPayment } from "@/lib/referral-paid";
import { offerProducts, type Product } from "@/lib/products";

export const runtime = "nodejs";

type Sub = { id: string; status: string; customer_id?: string; custom_data?: { workspace_id?: string | number; sig?: string } | null; items?: { price?: { id?: string } }[] };
type Evt = { event_id?: string; event_type: string; occurred_at: string; data: Sub };

/** Paddle -> Feedbaq. Public endpoint, authenticated only by the signature. Idempotent and order-safe. */
export async function POST(req: Request) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET ?? "";
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("paddle-signature"), secret)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  let evt: Evt;
  try { evt = JSON.parse(raw) as Evt; } catch { return NextResponse.json({ error: "Bad JSON" }, { status: 400 }); }
  // A refund or chargeback does not end the subscription by itself: tell the owner.
  if (evt.event_type === "adjustment.created") {
    const a = evt.data as unknown as { id: string; action?: string; subscription_id?: string | null };
    if (["refund", "chargeback", "chargeback_warning"].includes(a.action ?? ""))
      await notifyOwner(`Paddle ${a.action}`, `Adjustment ${a.id}, subscription ${a.subscription_id ?? "unknown"}. Check it in Paddle and cancel the subscription if access should end.`);
    return NextResponse.json({ ok: true });
  }
  if (!evt.event_type?.startsWith("subscription.")) return NextResponse.json({ ok: true, ignored: true });

  await ensureSchema();
  const sub = evt.data;
  const ws = Number(sub.custom_data?.workspace_id);
  if (!Number.isInteger(ws) || ws <= 0) return NextResponse.json({ ok: true, ignored: "no workspace" });

  const live = ["active", "trialing", "past_due"].includes(sub.status);
  const price = planForPrice(sub.items?.[0]?.price?.id);
  if (live && !price) {
    // Acknowledged so Paddle stops retrying, but someone may have paid for this: tell the owner.
    await notifyOwner("Paddle price not recognised", `Subscription ${sub.id} (workspace ${ws}) uses price ${sub.items?.[0]?.price?.id ?? "none"}. No plan was applied.`);
    return NextResponse.json({ ok: true, ignored: "unknown price" });
  }
  const at = new Date(evt.occurred_at);
  if (isNaN(at.getTime())) return NextResponse.json({ error: "Bad date" }, { status: 400 });

  // The id in custom_data comes from the buyer's browser: trust it only with our signature, or for a subscription we already linked.
  // An ending subscription may only end the one that is linked.
  const linked = (await db.execute(sql`SELECT product FROM product_plan WHERE workspace_id = ${ws} AND paddle_sub_id = ${sub.id}`)).rows.map((x) => (x as { product: Product }).product);
  if (!linked.length && (!live || sub.custom_data?.sig !== workspaceSig(ws))) return NextResponse.json({ ok: true, ignored: "not verified" });
  // A live subscription covers what its price says (All-in-One: all three). An ending one only ends what it is linked to.
  const targets = live ? offerProducts(price!.offer) : linked, plan = live ? price!.plan : "trial";
  const exists = (await db.execute(sql`SELECT 1 FROM workspace WHERE id = ${ws}`)).rows.length;
  if (!exists) return NextResponse.json({ ok: true, ignored: "no workspace" });
  // All rows change together, or Paddle retries the whole event.
  const applied = await db.transaction(async (tx) => {
    let n = 0;
    for (const product of targets) {
      // Only apply events newer than the last one we applied (Paddle may deliver out of order).
      // A row that another subscription still holds stays with it, or that one would keep billing unseen.
      const r = await tx.execute(sql`INSERT INTO product_plan (workspace_id, product, plan, paddle_sub_id, paddle_customer_id, paddle_status, paddle_updated_at)
        VALUES (${ws}, ${product}, ${plan}, ${sub.id}, ${sub.customer_id ?? null}, ${sub.status}, ${at.toISOString()})
        ON CONFLICT (workspace_id, product) DO UPDATE SET plan = excluded.plan, paddle_sub_id = excluded.paddle_sub_id, paddle_customer_id = excluded.paddle_customer_id,
          paddle_status = excluded.paddle_status, paddle_updated_at = excluded.paddle_updated_at, pro_until = NULL
        WHERE (product_plan.paddle_updated_at IS NULL OR product_plan.paddle_updated_at < excluded.paddle_updated_at)
          AND (product_plan.paddle_sub_id IS NULL OR product_plan.paddle_sub_id = excluded.paddle_sub_id
            OR COALESCE(product_plan.paddle_status, '') NOT IN ('active', 'trialing', 'past_due', 'paused')) RETURNING product`);
      n += r.rows.length;
    }
    // The same subscription moved to another price in Paddle: what it no longer covers goes back to Free.
    // The new timestamp stops a late, older event from giving it back.
    const dropped = await tx.execute(sql`UPDATE product_plan SET plan = 'trial', paddle_sub_id = NULL, paddle_status = NULL, paddle_updated_at = ${at.toISOString()}
      WHERE workspace_id = ${ws} AND paddle_sub_id = ${sub.id} AND product NOT IN ${targets} AND paddle_updated_at < ${at.toISOString()} RETURNING product`);
    n += dropped.rows.length;
    if (n) await tx.execute(sql`INSERT INTO audit_log (user_id, workspace_id, action, target, detail)
      VALUES (NULL, ${ws}, 'billing.plan', ${plan}, ${JSON.stringify({ event: evt.event_type, status: sub.status, products: targets })}::jsonb)`);
    return n;
  });
  if (live) {
    const held = (await db.execute(sql`SELECT product, paddle_sub_id FROM product_plan WHERE workspace_id = ${ws} AND product IN ${targets}
      AND paddle_sub_id <> ${sub.id} AND paddle_status IN ('active', 'trialing', 'past_due', 'paused')`)).rows as { product: string; paddle_sub_id: string }[];
    if (held.length) await notifyOwner("Paddle: two subscriptions for one product", `Workspace ${ws}: ${sub.id} also covers ${held.map((h) => `${h.product} (held by ${h.paddle_sub_id})`).join(", ")}. Cancel and refund one in Paddle.`);
  }
  // First payment of an invited workspace (once per workspace). A failure here must not fail the plan update.
  if (["subscription.created", "subscription.activated"].includes(evt.event_type) && sub.status === "active")
    await db.transaction((tx) => rewardFirstPayment(tx, ws, "paddle", null)).catch((e) => console.error(`[paddle] referral bonus failed: ${(e as Error).message}`));
  return NextResponse.json({ ok: true, applied: applied > 0 });
}
