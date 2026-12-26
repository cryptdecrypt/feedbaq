/** Sale totals, shared by the till (to show) and the server (to charge), so both always agree. Rupiah has no decimals. */
export function totals(subtotal: number, discount: number, servicePct: number, taxPct: number, currency: string) {
  const round = (n: number) => (currency === "IDR" ? Math.round(n) : Math.round(n * 100) / 100);
  const base = Math.max(subtotal - discount, 0);
  const service = round((base * servicePct) / 100);
  const tax = round(((base + service) * taxPct) / 100);
  return { service, tax, total: round(base + service + tax) };
}
