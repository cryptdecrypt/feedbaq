import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { mapStatus, verifyNotification } from "@/lib/midtrans";

export const runtime = "nodejs";
type N = { order_id?: string; status_code?: string; gross_amount?: string; signature_key?: string; transaction_status?: string; fraud_status?: string; payment_type?: string };

/** Midtrans -> Feedbaq payment notification. Public, authenticated only by the SHA-512 signature. Idempotent. */
export async function POST(req: Request) {
  const n = (await req.json().catch(() => null)) as N | null;
  if (!n || !verifyNotification(n, process.env.MIDTRANS_SERVER_KEY ?? "")) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  await ensureSchema();
  const pay = (await db.execute(sql`SELECT workspace_id, plan, period, amount, status FROM payment WHERE order_id = ${n.order_id}`)).rows[0] as
    { workspace_id: number; plan: string; period: string; amount: number; status: string } | undefined;
  if (!pay) return NextResponse.json({ ok: true, ignored: "unknown order" });
  if (Number(n.gross_amount) !== pay.amount) return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });

  const st = mapStatus(n.transaction_status ?? "", n.fraud_status);
  if (st !== "paid") {
    if (st === "failed") await db.execute(sql`UPDATE payment SET status = 'failed' WHERE order_id = ${n.order_id} AND status = 'pending'`);
    return NextResponse.json({ ok: true, status: st });
  }
  const done = await db.execute(sql`UPDATE payment SET status = 'paid', paid_at = now(), method = ${n.payment_type ?? null}
    WHERE order_id = ${n.order_id} AND status <> 'paid' RETURNING id`);
  if (!done.rows.length) return NextResponse.json({ ok: true, duplicate: true });

  const iv = pay.period === "year" ? sql`interval '1 year'` : sql`interval '1 month'`;
  // Renewing the same plan extends from the current expiry; a different plan starts now.
  await db.execute(sql`UPDATE workspace SET plan_expires_at =
      (CASE WHEN plan = ${pay.plan} AND plan_expires_at > now() THEN plan_expires_at ELSE now() END) + ${iv}, plan = ${pay.plan}
    WHERE id = ${pay.workspace_id}`);
  await db.execute(sql`INSERT INTO audit_log (user_id, workspace_id, action, target, detail)
    VALUES (NULL, ${pay.workspace_id}, 'billing.plan', ${pay.plan}, ${JSON.stringify({ provider: "midtrans", period: pay.period, method: n.payment_type ?? null })}::jsonb)`);
  return NextResponse.json({ ok: true, applied: true });
}
