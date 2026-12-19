import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { planForPrice, verifySignature } from "@/lib/paddle";

export const runtime = "nodejs";

type Sub = { id: string; status: string; customer_id?: string; custom_data?: { workspace_id?: string | number } | null; items?: { price?: { id?: string } }[] };
type Evt = { event_id?: string; event_type: string; occurred_at: string; data: Sub };

/** Paddle -> Feedbaq. Public endpoint, authenticated only by the signature. Idempotent and order-safe. */
export async function POST(req: Request) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET ?? "";
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("paddle-signature"), secret)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  let evt: Evt;
  try { evt = JSON.parse(raw) as Evt; } catch { return NextResponse.json({ error: "Bad JSON" }, { status: 400 }); }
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

  // Only apply events newer than the last one we applied (Paddle may deliver out of order).
  const r = await db.execute(sql`UPDATE workspace SET plan = ${plan}, plan_expires_at = NULL, paddle_sub_id = ${sub.id}, paddle_customer_id = ${sub.customer_id ?? null},
      paddle_status = ${sub.status}, paddle_updated_at = ${at.toISOString()}
    WHERE id = ${ws} AND (paddle_updated_at IS NULL OR paddle_updated_at < ${at.toISOString()}) RETURNING id`);
  if (r.rows.length) {
    await db.execute(sql`INSERT INTO audit_log (user_id, workspace_id, action, target, detail)
      VALUES (NULL, ${ws}, 'billing.plan', ${plan}, ${JSON.stringify({ event: evt.event_type, status: sub.status })}::jsonb)`);
  }
  return NextResponse.json({ ok: true, applied: r.rows.length > 0 });
}
