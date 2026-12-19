import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { guard } from "@/lib/auth";
import { HOSTED } from "@/lib/plans";
import { idrAmount, midtransEnabled, snapUrl } from "@/lib/midtrans";

export const runtime = "nodejs";
const Body = z.object({ plan: z.enum(["starter", "pro", "business"]), period: z.enum(["month", "year"]) });

/** Creates a Midtrans Snap payment page for a prepaid period and returns its URL. */
export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  if (!HOSTED || !midtransEnabled()) return NextResponse.json({ error: "Rupiah payment is not set up on this server." }, { status: 503 });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid plan or period" }, { status: 400 });
  const amount = idrAmount(p.data.plan, p.data.period)!;
  await ensureSchema();
  const ws = g.user.workspaceId;
  const cur = (await db.execute(sql`SELECT paddle_status FROM workspace WHERE id = ${ws}`)).rows[0] as { paddle_status: string | null };
  if (cur.paddle_status && ["active", "trialing", "past_due"].includes(cur.paddle_status))
    return NextResponse.json({ error: "This workspace already has a card subscription. Manage it from the card billing portal." }, { status: 409 });

  const orderId = `fb-${ws}-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;
  await db.execute(sql`INSERT INTO payment (workspace_id, order_id, plan, period, amount) VALUES (${ws}, ${orderId}, ${p.data.plan}, ${p.data.period}, ${amount})`);
  const base = (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, "");
  const name = `Feedbaq ${p.data.plan[0].toUpperCase() + p.data.plan.slice(1)} (${p.data.period === "year" ? "1 year" : "1 month"})`;
  const r = await fetch(snapUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: "Basic " + Buffer.from(process.env.MIDTRANS_SERVER_KEY + ":").toString("base64") },
    body: JSON.stringify({
      transaction_details: { order_id: orderId, gross_amount: amount },
      item_details: [{ id: `${p.data.plan}-${p.data.period}`, price: amount, quantity: 1, name }],
      customer_details: { email: g.user.email, first_name: g.user.name },
      callbacks: { finish: `${base}/billing?paid=1` },
      expiry: { unit: "hours", duration: 24 },
    }),
  }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as { redirect_url?: string } | null;
  if (!r?.ok || !j?.redirect_url) {
    console.error("midtrans checkout failed", r?.status);
    await db.execute(sql`UPDATE payment SET status = 'failed' WHERE order_id = ${orderId}`);
    return NextResponse.json({ error: "Could not start the payment. Please try again." }, { status: 502 });
  }
  return NextResponse.json({ url: j.redirect_url });
}
