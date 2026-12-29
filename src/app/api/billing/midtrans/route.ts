import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { guard, rateLimited } from "@/lib/auth";
import { dashboardUrl } from "@/lib/mail";
import { createCheckout, midtransEnv, midtransReady, prepaidState } from "@/lib/midtrans";
import { PAID_KEYS } from "@/lib/midtrans-plans";
import { PRODUCT_KEYS, isProduct } from "@/lib/products";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  if (!midtransReady()) return NextResponse.json({ enabled: false });
  await ensureSchema();
  const product = new URL(req.url).searchParams.get("product");
  const st = await prepaidState(db, g.user.workspaceId, isProduct(product) ? product : "echora");
  return NextResponse.json({ enabled: true, env: midtransEnv(), prepaid: st?.prepaid ?? null, paddleLive: !!st?.paddleLive });
}

/** Starts a one-time payment for the signed-in admin's own workspace. The client only names the plan; the price is looked up here. */
export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  const p = z.object({ product: z.enum(PRODUCT_KEYS), plan: z.enum(PAID_KEYS), cycle: z.enum(["month", "year"]) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Choose a plan" }, { status: 400 });
  if (rateLimited(`midtrans|${g.user.workspaceId}`)) return NextResponse.json({ error: "Too many attempts, try again later" }, { status: 429 });
  await ensureSchema();
  const r = await createCheckout(g.user, p.data.product, p.data.plan, p.data.cycle, dashboardUrl(req));
  return r.ok ? NextResponse.json({ ok: true, url: r.url }) : NextResponse.json({ error: r.error }, { status: r.status });
}
