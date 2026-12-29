import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { guard } from "@/lib/auth";
import { ensureBiz } from "@/lib/biz";
import { BIZ_LIMITS } from "@/lib/plan-limits";
import { HOSTED, bizLimit, bizUsage, monthlyLimit, usedThisMonth } from "@/lib/plans";
import { getBonus } from "@/lib/promo";
import { PRICES, YEARLY_PRICES, billingEnabled, paddleEnv, yearlyEnabled, workspaceSig } from "@/lib/paddle";
import { midtransReady } from "@/lib/midtrans";
import { isProduct } from "@/lib/products";

export const runtime = "nodejs";

/** Checkout configuration for the signed-in admin. The client token is public by design (Paddle.js needs it in the browser). */
export async function GET(req: Request) {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const asked = new URL(req.url).searchParams.get("product");
  const product = isProduct(asked) ? asked : "echora";
  const ws = g.user.workspaceId;
  const w = (await db.execute(sql`SELECT paddle_status FROM product_plan WHERE workspace_id = ${ws} AND product = ${product}`)).rows[0] as { paddle_status: string | null } | undefined;
  const plan = g.user.plans[product], enabled = billingEnabled(product);
  // A live subscription gets no checkout data: a second checkout would create a second subscription that keeps billing.
  const subscribed = ["active", "trialing", "past_due", "paused"].includes(w?.paddle_status ?? "");
  return NextResponse.json({
    product, plans: g.user.plans, hosted: HOSTED, midtrans: midtransReady(), enabled, env: paddleEnv(), plan, status: w?.paddle_status ?? null,
    // Usage that belongs to the product being looked at.
    used: product === "echora" ? await usedThisMonth(ws) : 0, limit: product === "echora" ? monthlyLimit(plan) : null, bonus: product === "echora" ? await getBonus(ws) : 0,
    business: product === "kasora" ? await ensureBiz().then(async () => { const used = await bizUsage(ws); return (Object.keys(BIZ_LIMITS.trial) as (keyof typeof used)[]).map((kind) => ({ kind, used: used[kind], limit: bizLimit(plan, kind) })); }) : [],
    workspaceId: ws, workspaceSig: workspaceSig(ws), email: g.user.email,
    // Checkout runs on the approved public domain; the dashboard (app subdomain) hands over to it.
    checkoutOrigin: process.env.MARKETING_HOST ? `https://${process.env.MARKETING_HOST}` : "", dashboardUrl: process.env.DASHBOARD_URL ?? "",
    subscribed, portal: Boolean(process.env.PADDLE_API_KEY), ...(enabled && !subscribed ? { clientToken: process.env.PADDLE_CLIENT_TOKEN, prices: PRICES[product], ...(yearlyEnabled(product) ? { yearlyPrices: YEARLY_PRICES[product] } : {}) } : {}),
  });
}
