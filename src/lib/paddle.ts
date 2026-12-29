import { createHmac, timingSafeEqual } from "node:crypto";
import { PRODUCT_KEYS, type Product } from "@/lib/products";

/** Paddle Billing. Everything is configured with env vars so the same image works for sandbox and live. */
export const paddleEnv = () => (process.env.PADDLE_ENV === "production" ? "production" : "sandbox");
type Ids = Record<string, string | undefined>;
/** Echora keeps the original variable names (PADDLE_PRICE_PRO); the others add the product (PADDLE_PRICE_KASORA_PRO). */
const ids = (suffix: string) => Object.fromEntries(PRODUCT_KEYS.map((p) => {
  const env = (plan: string) => process.env[`PADDLE_PRICE_${p === "echora" ? "" : `${p.toUpperCase()}_`}${plan.toUpperCase()}${suffix}`] || undefined;
  return [p, { starter: env("starter"), pro: env("pro"), business: env("business") } as Ids];
})) as Record<Product, Ids>;
export const PRICES = ids("");
/** Optional yearly prices (20% off). The annual toggle only appears when all three of a product are set. */
export const YEARLY_PRICES = ids("_YEARLY");
const complete = (x: Ids) => !!(x.starter && x.pro && x.business);
export const yearlyEnabled = (p: Product) => complete(YEARLY_PRICES[p]);
export const billingEnabled = (p: Product) => !!(process.env.PADDLE_CLIENT_TOKEN && process.env.PADDLE_WEBHOOK_SECRET) && complete(PRICES[p]);

export function planForPrice(priceId: string | undefined): { product: Product; plan: string } | null {
  if (!priceId) return null;
  for (const product of PRODUCT_KEYS) {
    const hit = [...Object.entries(PRICES[product]), ...Object.entries(YEARLY_PRICES[product])].find(([, id]) => id === priceId);
    if (hit) return { product, plan: hit[0] };
  }
  return null;
}

/** Signs the workspace id sent to checkout, so a buyer cannot attach a subscription to someone else's workspace. */
export const workspaceSig = (ws: number) => createHmac("sha256", process.env.PADDLE_WEBHOOK_SECRET ?? "").update(`ws:${ws}`).digest("hex");

/** Header format: "ts=1671552777;h1=<hex hmac sha256 of `${ts}:${rawBody}`>". Rejects anything older than 5 minutes. */
export function verifySignature(raw: string, header: string | null, secret: string, now = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(";").map((p) => p.split("=", 2) as [string, string]));
  const ts = Number(parts.ts);
  if (!ts || !parts.h1 || Math.abs(now / 1000 - ts) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${parts.ts}:${raw}`).digest();
  let given: Buffer;
  try { given = Buffer.from(parts.h1, "hex"); } catch { return false; }
  return given.length === expected.length && timingSafeEqual(given, expected);
}
