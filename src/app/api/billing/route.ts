import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { guard } from "@/lib/auth";
import { ensureBiz } from "@/lib/biz";
import { BIZ_LIMITS } from "@/lib/plan-limits";
import { HOSTED, bizLimit, bizUsage, monthlyLimit, planKey, usedThisMonth } from "@/lib/plans";
import { getBonus } from "@/lib/promo";
import { PRICES, YEARLY_PRICES, billingEnabled, paddleEnv, yearlyEnabled, workspaceSig } from "@/lib/paddle";
import { midtransReady } from "@/lib/midtrans";

export const runtime = "nodejs";

/** Checkout configuration for the signed-in admin. The client token is public by design (Paddle.js needs it in the browser). */
export async function GET() {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const w = (await db.execute(sql`SELECT w.plan, w.paddle_status, ${planKey} AS key FROM workspace w WHERE w.id = ${g.user.workspaceId}`)).rows[0] as { plan: string; paddle_status: string | null; key: string };
  const enabled = billingEnabled();
  // A live subscription gets no checkout data: a second checkout would create a second subscription that keeps billing.
  const subscribed = ["active", "trialing", "past_due", "paused"].includes(w.paddle_status ?? "");
  return NextResponse.json({
    hosted: HOSTED, midtrans: midtransReady(), enabled, env: paddleEnv(), plan: w.plan, status: w.paddle_status,
    used: await usedThisMonth(g.user.workspaceId), limit: monthlyLimit(w.key), legacy: w.key === "legacy", bonus: await getBonus(g.user.workspaceId),
    business: await ensureBiz().then(async () => { const used = await bizUsage(g.user.workspaceId); return (Object.keys(BIZ_LIMITS.trial) as (keyof typeof used)[]).map((kind) => ({ kind, used: used[kind], limit: bizLimit(w.key, kind) })); }),
    workspaceId: g.user.workspaceId, workspaceSig: workspaceSig(g.user.workspaceId), email: g.user.email,
    // Checkout runs on the approved public domain; the dashboard (app subdomain) hands over to it.
    checkoutOrigin: process.env.MARKETING_HOST ? `https://${process.env.MARKETING_HOST}` : "", dashboardUrl: process.env.DASHBOARD_URL ?? "",
    subscribed, portal: Boolean(process.env.PADDLE_API_KEY), ...(enabled && !subscribed ? { clientToken: process.env.PADDLE_CLIENT_TOKEN, prices: PRICES, ...(yearlyEnabled() ? { yearlyPrices: YEARLY_PRICES } : {}) } : {}),
  });
}

/** A suspended workspace can explicitly continue on the Free plan (it is one of the plans on offer). */
export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  const r = await db.execute(sql`UPDATE workspace SET plan = 'trial' WHERE id = ${g.user.workspaceId} AND plan = 'suspended' AND paddle_sub_id IS NULL RETURNING id`);
  return r.rows.length ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Nothing to change." }, { status: 400 });
}
