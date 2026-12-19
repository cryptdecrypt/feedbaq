import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { guard } from "@/lib/auth";
import { HOSTED, monthlyLimit, usedThisMonth } from "@/lib/plans";
import { getBonus } from "@/lib/promo";
import { PRICES, billingEnabled, paddleEnv } from "@/lib/paddle";
import { IDR_MONTHLY, midtransEnabled } from "@/lib/midtrans";

export const runtime = "nodejs";

/** Checkout configuration for the signed-in admin. The client token is public by design (Paddle.js needs it in the browser). */
export async function GET() {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const w = (await db.execute(sql`SELECT CASE WHEN plan_expires_at IS NOT NULL AND plan_expires_at < now() THEN 'trial' ELSE plan END AS plan, paddle_status, plan_expires_at AS "expiresAt" FROM workspace WHERE id = ${g.user.workspaceId}`)).rows[0] as { plan: string; paddle_status: string | null; expiresAt: string | null };
  const enabled = billingEnabled();
  return NextResponse.json({
    hosted: HOSTED, enabled, idr: HOSTED && midtransEnabled() ? IDR_MONTHLY : null, expiresAt: w.expiresAt, env: paddleEnv(), plan: w.plan, status: w.paddle_status,
    used: await usedThisMonth(g.user.workspaceId), limit: monthlyLimit(w.plan), bonus: await getBonus(g.user.workspaceId),
    workspaceId: g.user.workspaceId, email: g.user.email,
    ...(enabled ? { clientToken: process.env.PADDLE_CLIENT_TOKEN, prices: PRICES } : {}),
  });
}
