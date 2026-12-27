import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { planForPrice, verifySignature, workspaceSig } from "@/lib/paddle";
import { notifyOwner } from "@/lib/ops";
import { rewardFirstPayment } from "@/lib/referral-paid";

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
  const plan = live ? planForPrice(sub.items?.[0]?.price?.id) : "trial";
  if (!plan) return NextResponse.json({ ok: true, ignored: "unknown price" });
  const at = new Date(evt.occurred_at);
  if (isNaN(at.getTime())) return NextResponse.json({ error: "Bad date" }, { status: 400 });

  // The id in custom_data comes from the buyer's browser: trust it only with our signature, or for a subscription we already linked.
  // An ending subscription may only end the one that is linked.
  const linked = (await db.execute(sql`SELECT paddle_sub_id AS s FROM workspace WHERE id = ${ws}`)).rows[0] as { s: string | null } | undefined;
  const same = linked?.s === sub.id;
  if (!same && (!live || sub.custom_data?.sig !== workspaceSig(ws))) return NextResponse.json({ ok: true, ignored: "not verified" });
  // Only apply events newer than the last one we applied (Paddle may deliver out of order).
  const r = await db.execute(sql`UPDATE workspace SET plan = ${plan}, paddle_sub_id = ${sub.id}, paddle_customer_id = ${sub.customer_id ?? null},
      pro_until = NULL, paddle_status = ${sub.status}, paddle_updated_at = ${at.toISOString()}
    WHERE id = ${ws} AND (paddle_updated_at IS NULL OR paddle_updated_at < ${at.toISOString()}) RETURNING id`);
  if (r.rows.length) {
    await db.execute(sql`INSERT INTO audit_log (user_id, workspace_id, action, target, detail)
      VALUES (NULL, ${ws}, 'billing.plan', ${plan}, ${JSON.stringify({ event: evt.event_type, status: sub.status })}::jsonb)`);
  }
  // First payment of an invited workspace (once per workspace). A failure here must not fail the plan update.
  if (["subscription.created", "subscription.activated"].includes(evt.event_type) && sub.status === "active")
    await db.transaction((tx) => rewardFirstPayment(tx, ws, "paddle", null)).catch((e) => console.error(`[paddle] referral bonus failed: ${(e as Error).message}`));
  return NextResponse.json({ ok: true, applied: r.rows.length > 0 });
}
