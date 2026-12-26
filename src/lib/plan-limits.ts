/** Limits of the business tools per plan. Plain data so both the server and the pricing pages read one source.
 *  sales and bookings reset each calendar month (UTC); items and customers are totals stored.
 *  Nothing here expires with time, and reading, exporting, cancelling and reports are never limited. */
export const BIZ_LIMITS = {
  trial: { sales: 300, bookings: 50, items: 50, customers: 200 },
  starter: { sales: 3000, bookings: 500, items: 500, customers: 2000 },
  pro: { sales: 15000, bookings: 3000, items: 1000, customers: 10000 },
  business: { sales: 100000, bookings: 20000, items: 5000, customers: 50000 },
} as const;
export type BizKind = keyof (typeof BIZ_LIMITS)["trial"];
/** The till keeps working a little past the number so it does not stop in the middle of a queue. */
export const BIZ_LABEL: Record<BizKind, string> = { sales: "Sales per month (the till keeps working past it)", bookings: "Bookings added by staff per month", items: "Products and services", customers: "Saved customers" };
