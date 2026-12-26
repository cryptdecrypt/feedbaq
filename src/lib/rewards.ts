/**
 * Reward amounts and limits for bug reports and paid referrals. Change them only here (safe to import in client components).
 * Rewards are bonus decisions: a one-time balance that is spent after the monthly plan limit, so they work on every plan.
 * They must never depend on the content, rating or number of anyone's reviews.
 */
export const SEVERITY = {
  low: { label: "Low", bonus: 100, example: "A typo, a broken layout or a dead link." },
  medium: { label: "Medium", bonus: 300, example: "A feature fails but there is another way to get the job done." },
  high: { label: "High", bonus: 1000, example: "Work is lost, a main feature cannot be used, or usage and plan dates are counted wrong." },
  critical: { label: "Critical", bonus: 5000, example: "Another workspace's data is visible, an account can be taken over, or payment can be bypassed." },
} as const;
export type Severity = keyof typeof SEVERITY;
export const SEVERITIES = Object.keys(SEVERITY) as [Severity, ...Severity[]];

export const CATEGORY = { logic: "Plans, limits or payments", classification: "Import, connectors or classification", feature: "Feature or page", security: "Security", other: "Other" } as const;
export type Category = keyof typeof CATEGORY;
export const isCategory = (s: string): s is Category => Object.hasOwn(CATEGORY, s);

export const BUG_STATUS = { new: "New", in_progress: "In progress", valid: "Valid", rejected: "Not accepted", duplicate: "Duplicate" } as const;
export type BugStatus = keyof typeof BUG_STATUS;

/** Both limits are per workspace (not per user), because a workspace can add any number of members. */
export const BUG = { perDay: 5, yearCap: 10_000, maxFileBytes: 4 * 1024 * 1024 };

/**
 * Second referral reward, on top of the first-classification bonus in promo.ts: paid when an invited workspace buys its first plan.
 * The invited workspace gets its part right away, the referrer after holdDays (same length as the refund window).
 */
export const REFERRAL_PAID = { inviteeBonus: 500, referrerBonus: 1000, holdDays: 14, yearMax: 10 };
