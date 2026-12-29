import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { guard } from "@/lib/auth";
import { paddleEnv } from "@/lib/paddle";
import { SUPPORT } from "@/lib/site";
import { isOffer, offerProducts } from "@/lib/products";

export const runtime = "nodejs";

/** A one-time link to Paddle's customer portal, where a subscriber changes plan details, card or cancels. Needs PADDLE_API_KEY. */
export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const key = process.env.PADDLE_API_KEY;
  const product = ((await req.json().catch(() => null)) as { product?: string } | null)?.product;
  if (!isOffer(product)) return NextResponse.json({ error: "Choose a product" }, { status: 400 });
  const w = (await db.execute(sql`SELECT paddle_customer_id AS c, paddle_sub_id AS s FROM product_plan WHERE workspace_id = ${g.user.workspaceId} AND product IN ${offerProducts(product)} AND paddle_sub_id IS NOT NULL LIMIT 1`)).rows[0] as { c: string | null; s: string | null } | undefined;
  if (!key || !w?.c || !w.s) return NextResponse.json({ error: `Use the link in your Paddle receipt email, or write to ${SUPPORT}.` }, { status: 503 });
  const base = paddleEnv() === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
  const res = await fetch(`${base}/customers/${encodeURIComponent(w.c)}/portal-sessions`, {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ subscription_ids: [w.s] }), signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  const url = ((await res?.json().catch(() => null)) as { data?: { urls?: { general?: { overview?: string } } } } | null)?.data?.urls?.general?.overview;
  if (!res?.ok || !url) {
    console.error(`[paddle] portal session failed: HTTP ${res?.status ?? "no response"}`);
    return NextResponse.json({ error: "Could not open the billing portal. Try again in a moment." }, { status: 502 });
  }
  return NextResponse.json({ url });
}
