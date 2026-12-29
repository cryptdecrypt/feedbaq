import type { Plans, Product } from "@/lib/products";
/** Limits of the business tools per plan. Plain data so both the server and the pricing pages read one source.
 *  sales and bookings reset each calendar month (UTC); items and customers are totals stored.
 *  Nothing here expires with time, and nothing already recorded is deleted. */
export const BIZ_LIMITS = {
  trial: { sales: 300, bookings: 50, items: 30, customers: 100 },
  starter: { sales: 3000, bookings: 500, items: 500, customers: 2000 },
  pro: { sales: 15000, bookings: 3000, items: 1000, customers: 10000 },
  business: { sales: 100000, bookings: 20000, items: 5000, customers: 50000 },
} as const;
export type BizKind = keyof (typeof BIZ_LIMITS)["trial"];
/** The till keeps working a little past the number so it does not stop in the middle of a queue. */
export const BIZ_LABEL: Record<BizKind, string> = { sales: "Sales per month (the till keeps working past it)", bookings: "Bookings added by staff per month", items: "Products and services", customers: "Saved customers" };

/** What Free leaves out, besides the numbers above. */
export const FREE_USERS = 5;
export const FREE_REPORT_DAYS = 7;
export const isFree = (plan: string) => plan === "trial";

/** People on the team, by Crewora plan. A paid Echora or Kasora plan also lifts the Free number a little. */
export const TEAM_LIMITS: Record<string, number> = { trial: FREE_USERS, starter: 15, pro: 50, business: 200 };
export const PAID_LOGINS = 10;
export const teamLimit = (plans: Plans): number =>
  Math.max(TEAM_LIMITS[plans.crewora] ?? FREE_USERS, plans.echora !== "trial" || plans.kasora !== "trial" ? PAID_LOGINS : FREE_USERS);

/** Paid plan prices in US dollars, the same for each product. Must match the prices configured in Paddle. */
export const USD_PLANS = [
  { key: "starter", name: "Starter", price: 7, yearly: 67 },
  { key: "pro", name: "Pro", price: 17, yearly: 163 },
  { key: "business", name: "Business", price: 47, yearly: 451 },
];
export const PLAN_COLS = ["trial", "starter", "pro", "business"] as const;
export const PLAN_NAMES = ["Free", "Starter", "Pro", "Business"];

/** AI-analyzed reviews and AI reply drafts per month, by plan. The server enforces these and the pricing page prints them. */
export const REVIEW_LIMITS: Record<string, number> = { trial: 100, starter: 2000, pro: 15000, business: 50000 };
export const DRAFT_LIMITS: Record<string, number> = { trial: 10, starter: 100, pro: 1000, business: 5000 };

const by = (limits: Record<string, number>) => PLAN_COLS.map((p) => limits[p].toLocaleString("en-US"));
const biz = (kind: BizKind) => PLAN_COLS.map((p) => BIZ_LIMITS[p][kind].toLocaleString("en-US"));
const paidOnly = ["–", "✓", "✓", "✓"], everyPlan = ["✓", "✓", "✓", "✓"];
const history = [`${FREE_REPORT_DAYS} days`, "12 months", "12 months", "12 months"];
const support = ["Priority support and guided onboarding", "–", "–", "–", "✓"];

/** Comparison table of one product: label, then Free, Starter, Pro, Business. Pricing and Billing both print it. */
export const planRows = (product: Product): string[][] => ({
  echora: [
    ["Reviews decided per month", ...by(REVIEW_LIMITS)], ["AI reply drafts per month", ...by(DRAFT_LIMITS)],
    ["Connected sources", "1", "10", "10", "10"], ["Source sync", "Daily or weekly", "Hourly", "Hourly", "Hourly"],
    ["One action per review", ...everyPlan], ["Topics and rules", ...everyPlan], ["Escalation alerts and API", ...everyPlan], support,
  ],
  kasora: [
    [BIZ_LABEL.sales, ...biz("sales")], [BIZ_LABEL.bookings, ...biz("bookings")], [BIZ_LABEL.items, ...biz("items")], [BIZ_LABEL.customers, ...biz("customers")],
    ["Cash drawer, receipts, online booking page", ...everyPlan], ["Sales history and reports", ...history],
    ["Pay later and sales CSV", ...paidOnly], ["Logo on receipts", ...paidOnly], support,
  ],
  crewora: [
    ["People on the team", ...by(TEAM_LIMITS)], ["Clock in and out, leave, shifts and requests", ...everyPlan], ["Attendance history", ...history],
    ["Payroll and payslips", ...paidOnly], ["Branches", ...paidOnly], ["Location check at clock-in", ...paidOnly], ["Attendance CSV", ...paidOnly], support,
  ],
})[product];
/** The few lines on a plan card: rows of the table below, leaving out what that plan does not have. */
const HIGHLIGHTS: Record<Product, number[]> = { echora: [0, 1, 2, 3], kasora: [0, 1, 2, 3, 6], crewora: [0, 1, 2, 3, 4, 5] };
export const planHighlights = (product: Product, plan: (typeof PLAN_COLS)[number]): string[] => {
  const i = PLAN_COLS.indexOf(plan), rows = planRows(product);
  return HIGHLIGHTS[product].map((n) => rows[n]).filter((r) => r[i + 1] !== "–").map((r) => (r[i + 1] === "✓" ? r[0] : `${r[0]}: ${r[i + 1]}`));
};
