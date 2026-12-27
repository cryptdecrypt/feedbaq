/** Limits of the business tools per plan. Plain data so both the server and the pricing pages read one source.
 *  sales and bookings reset each calendar month (UTC); items and customers are totals stored.
 *  Nothing here expires with time, and nothing already recorded is deleted. */
export const BIZ_LIMITS = {
  trial: { sales: 300, bookings: 50, items: 30, customers: 100 },
  /** Free workspaces created before December 2026 keep what they signed up for. */
  legacy: { sales: 300, bookings: 50, items: 50, customers: 200 },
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
export const isFree = (plan: string) => plan === "trial" || plan === "legacy";
export const PAID_ROWS: string[][] = [
  ["Team members", String(FREE_USERS), "Unlimited", "Unlimited", "Unlimited"],
  ["Attendance, leave, shifts and staff requests", "✓", "✓", "✓", "✓"],
  ["Payroll and branches", "–", "✓", "✓", "✓"],
  ["Sales and attendance history", `${FREE_REPORT_DAYS} days`, "12 months", "12 months", "12 months"],
  ["Pay later, sales and attendance CSV", "–", "✓", "✓", "✓"],
  ["Location check at clock-in", "–", "✓", "✓", "✓"],
  ["Logo on receipts", "–", "✓", "✓", "✓"],
];

/** Paid plan prices in US dollars, shown on the landing page and in Billing. Must match the prices configured in Paddle. */
export const USD_PLANS = [
  { key: "starter", name: "Starter", price: 7, yearly: 67, feats: ["2,000 reviews/month", "100 AI reply drafts/month", "Hourly source sync", "Unlimited team members"] },
  { key: "pro", name: "Pro", price: 17, yearly: 163, feats: ["15,000 reviews/month", "1,000 AI reply drafts/month", "Everything in Starter"] },
  { key: "business", name: "Business", price: 47, yearly: 451, feats: ["50,000 reviews/month", "5,000 AI reply drafts/month", "Priority support", "Guided onboarding"] },
];

/** AI-analyzed reviews and AI reply drafts per month, by plan. The server enforces these and the pricing page prints them. */
export const REVIEW_LIMITS: Record<string, number> = { trial: 100, legacy: 200, starter: 2000, pro: 15000, business: 50000 };
export const DRAFT_LIMITS: Record<string, number> = { trial: 10, legacy: 10, starter: 100, pro: 1000, business: 5000 };
