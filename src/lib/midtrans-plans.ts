import type { Product } from "@/lib/products";

/** Rupiah prices for one-time payments through Midtrans. Change them only here (safe to import in client components). */
export const PAID_PLANS = {
  starter: { name: "Starter", month: 79_000, year: 660_000 },
  pro: { name: "Pro", month: 189_000, year: 1_810_000 },
  business: { name: "Business", month: 750_000, year: 7_200_000 },
} as const;
export type PaidPlan = keyof typeof PAID_PLANS;
/** Crewora's Pro keeps the higher price; everything else is the table above. */
export const idrPlan = (product: Product, plan: PaidPlan): { name: string; month: number; year: number } =>
  product === "crewora" && plan === "pro" ? { name: "Pro", month: 270_000, year: 2_592_000 } : PAID_PLANS[plan];
export const PAID_KEYS = Object.keys(PAID_PLANS) as [PaidPlan, ...PaidPlan[]];
export const CYCLES = { month: { label: "30 days", days: 30 }, year: { label: "1 year", days: 365 } } as const;
export type Cycle = keyof typeof CYCLES;

export const isPaidPlan = (s: string | null | undefined): s is PaidPlan => !!s && Object.hasOwn(PAID_PLANS, s);
export const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");
const DAY = 86_400_000;

export type Prepaid = { plan: PaidPlan; until: number };
/** True when buying `plan` would be a step down from the prepaid plan that is still running. */
export const isDowngrade = (cur: Prepaid | null, plan: PaidPlan, now: number) => !!cur && cur.until > now && PAID_PLANS[plan].month < PAID_PLANS[cur.plan].month;

/**
 * What a paid order does to the prepaid time. Same plan: days are added. Higher plan: it starts now and the remaining days are
 * converted by price. Lower plan (blocked at checkout, but a payment can still arrive late): its value is converted into days of the
 * current plan, so nobody pays for nothing. `days` is what this order added and what a refund takes back.
 */
export function applyPurchase(cur: Prepaid | null, plan: PaidPlan, days: number, now: number, product: Product = "echora"): Prepaid & { days: number } {
  if (!cur || cur.until <= now) return { plan, until: now + days * DAY, days };
  if (cur.plan === plan) return { plan, until: cur.until + days * DAY, days };
  const ratio = idrPlan(product, cur.plan).month / idrPlan(product, plan).month;
  if (isDowngrade(cur, plan, now)) {
    const d = Math.max(1, Math.floor(days / ratio));
    return { plan: cur.plan, until: cur.until + d * DAY, days: d };
  }
  return { plan, until: Math.round(now + (cur.until - now) * ratio + days * DAY), days };
}
