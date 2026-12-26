import { createHmac, timingSafeEqual } from "node:crypto";

/** Paddle Billing. Everything is configured with env vars so the same image works for sandbox and live. */
export const paddleEnv = () => (process.env.PADDLE_ENV === "production" ? "production" : "sandbox");
export const PRICES: Record<string, string | undefined> = {
  starter: process.env.PADDLE_PRICE_STARTER, pro: process.env.PADDLE_PRICE_PRO, business: process.env.PADDLE_PRICE_BUSINESS,
};
/** Optional yearly prices (20% off). The annual toggle only appears when all three are set. */
export const YEARLY_PRICES: Record<string, string | undefined> = {
  starter: process.env.PADDLE_PRICE_STARTER_YEARLY, pro: process.env.PADDLE_PRICE_PRO_YEARLY, business: process.env.PADDLE_PRICE_BUSINESS_YEARLY,
};
export const yearlyEnabled = () => !!(YEARLY_PRICES.starter && YEARLY_PRICES.pro && YEARLY_PRICES.business);
export const billingEnabled = () => !!(process.env.PADDLE_CLIENT_TOKEN && process.env.PADDLE_WEBHOOK_SECRET && PRICES.starter && PRICES.pro && PRICES.business);

export function planForPrice(priceId: string | undefined): string | null {
  if (!priceId) return null;
  return [...Object.entries(PRICES), ...Object.entries(YEARLY_PRICES)].find(([, id]) => id === priceId)?.[0] ?? null;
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
