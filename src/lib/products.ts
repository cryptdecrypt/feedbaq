/** The three products sold on their own. One app and one database; a product is a set of pages with its own subscription. */
export const PRODUCT_KEYS = ["echora", "kasora", "crewora"] as const;
export type Product = (typeof PRODUCT_KEYS)[number];
export type Plans = Record<Product, string>;

export const PRODUCTS: Record<Product, { name: string; what: string; tagline: string; start: string; pages: string[] }> = {
  echora: { name: "Echora", what: "Customer reviews with AI", tagline: "Know which review to answer first.", start: "/inbox", pages: ["inbox", "topics", "rules", "connectors", "sources", "import", "integrations"] },
  kasora: { name: "Kasora", what: "Cashier and booking", tagline: "Take bookings and record every sale.", start: "/pos", pages: ["pos", "bookings", "customers", "catalog", "reports", "receipt", "business"] },
  crewora: { name: "Crewora", what: "Staff attendance and pay", tagline: "From clock-in to payslip.", start: "/attendance", pages: ["attendance", "schedule", "payroll"] },
};

export const isProduct = (s: string | null | undefined): s is Product => !!s && (PRODUCT_KEYS as readonly string[]).includes(s);
/** Every plan map is complete: a product nobody has paid for is on Free ("trial"). */
export const plansOf = (stored: Partial<Record<string, string>> | null | undefined): Plans =>
  Object.fromEntries(PRODUCT_KEYS.map((p) => [p, stored?.[p] ?? "trial"])) as Plans;
/** Where someone lands after signing in: the product they are on, else the shared overview. */
export const startFor = (host: string) => { const p = productOfHost(host); return p ? PRODUCTS[p].start : "/home"; };
/** The product a page belongs to, or null for pages shared by all of them (overview, team, billing, settings). */
export const productOfPath = (path: string): Product | null => PRODUCT_KEYS.find((p) => PRODUCTS[p].pages.includes(path.split("/")[1] ?? "")) ?? null;
/** "kasora.example.com" -> "kasora". */
export const productOfHost = (host: string): Product | null => { const first = host.toLowerCase().split(".")[0]; return isProduct(first) ? first : null; };

/**
 * With one subdomain per product, the host a page should be served from, or null to stay. `root` is the shared domain (empty: the
 * split is off), `app` the old signed-in host that now forwards. Shared pages stay wherever the visitor is.
 */
export function productRedirect(host: string, path: string, root: string, app: string): string | null {
  if (!root) return null;
  const want = productOfPath(path), here = host.toLowerCase();
  if (!want || (here !== app && !(productOfHost(here) && here.endsWith(`.${root}`)))) return null;
  const to = `${want}.${root}`;
  return to === here ? null : to;
}

/** What can be bought: one product, or All-in-One, which gives all three the same plan for one price. */
export const OFFERS = [...PRODUCT_KEYS, "all"] as const;
export type Offer = (typeof OFFERS)[number];
export const isOffer = (v: unknown): v is Offer => OFFERS.includes(v as Offer);
export const offerProducts = (o: Offer): readonly Product[] => (o === "all" ? PRODUCT_KEYS : [o]);
export const offerName = (o: Offer): string => (o === "all" ? "All-in-One" : PRODUCTS[o].name);
