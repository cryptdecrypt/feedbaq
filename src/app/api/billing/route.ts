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
import { PRODUCT_KEYS, isOffer, offerProducts } from "@/lib/products";

export const runtime = "nodejs";

/** Checkout configuration for the signed-in admin. The client token is public by design (Paddle.js needs it in the browser). */
export async function GET(req: Request) {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const asked = new URL(req.url).searchParams.get("product");
  const offer = isOffer(asked) ? asked : "echora";
  const ws = g.user.workspaceId;
  const rows = (await db.execute(sql`SELECT product, paddle_status, paddle_sub_id FROM product_plan WHERE workspace_id = ${ws}`)).rows as { product: string; paddle_status: string | null; paddle_sub_id: string | null }[];
  const live = (s: string | null | undefined) => ["active", "trialing", "past_due", "paused"].includes(s ?? "");
  const covered = offerProducts(offer).map((p) => rows.find((r) => r.product === p));
  // A live subscription gets no checkout data: a second checkout would create a second subscription that keeps billing.
  // For All-in-One that means any one of the three.
  const subscribed = covered.some((r) => live(r?.paddle_status));
  // One subscription that covers all three.
  const bundle = PRODUCT_KEYS.every((p) => rows.some((r) => r.product === p && live(r.paddle_status) && r.paddle_sub_id === rows[0].paddle_sub_id));
  const plan = offer !== "all" ? g.user.plans[offer] : bundle ? g.user.plans.echora : "trial";
  const status = offer !== "all" || bundle ? covered[0]?.paddle_status ?? null : null;
  const enabled = billingEnabled(offer);
  return NextResponse.json({
    product: offer, plans: g.user.plans, bundle, hosted: HOSTED, midtrans: midtransReady(), enabled, env: paddleEnv(), plan, status,
    // Usage that belongs to the product being looked at.
    used: offer === "echora" ? await usedThisMonth(ws) : 0, limit: offer === "echora" ? monthlyLimit(plan) : null, bonus: offer === "echora" ? await getBonus(ws) : 0,
    business: offer === "kasora" ? await ensureBiz().then(async () => { const used = await bizUsage(ws); return (Object.keys(BIZ_LIMITS.trial) as (keyof typeof used)[]).map((kind) => ({ kind, used: used[kind], limit: bizLimit(plan, kind) })); }) : [],
    workspaceId: ws, workspaceSig: workspaceSig(ws), email: g.user.email,
    // Checkout runs on the approved public domain; the dashboard (app subdomain) hands over to it.
    checkoutOrigin: process.env.MARKETING_HOST ? `https://${process.env.MARKETING_HOST}` : "", dashboardUrl: process.env.DASHBOARD_URL ?? "",
    subscribed, portal: Boolean(process.env.PADDLE_API_KEY), ...(enabled && !subscribed ? { clientToken: process.env.PADDLE_CLIENT_TOKEN, prices: PRICES[offer], ...(yearlyEnabled(offer) ? { yearlyPrices: YEARLY_PRICES[offer] } : {}) } : {}),
  });
}
