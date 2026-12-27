/** The product list as a spreadsheet: one header row, one item per line. Used by the export, the import page and the server. */
export const ITEM_HEAD = ["name", "sku", "kind", "price", "cost", "stock", "duration_minutes", "on_sale"];

export type ItemRow = { name: string; sku?: string | null; kind?: "product" | "service"; price?: number; cost?: number; stock?: number | null; duration?: number | null; active?: boolean };

const ALIASES: Record<string, string[]> = {
  name: ["name", "nama", "product", "item", "produk"], sku: ["sku", "barcode", "code", "kode"], kind: ["kind", "type", "jenis"],
  price: ["price", "harga", "harga jual"], cost: ["cost", "modal", "harga modal"], stock: ["stock", "stok", "qty"],
  duration: ["duration_minutes", "duration", "durasi"], active: ["on_sale", "active", "dijual"],
};

/** "Rp15.000", "15,000" and "15000.00" are all fifteen thousand; "12,50" is twelve and a half. NaN when it is not a number. */
export function parseAmount(raw: string): number {
  const t = raw.replace(/[^\d.,-]/g, "");
  if (!/\d/.test(t)) return NaN;
  const dec = t.match(/[.,](\d{1,2})$/);
  const whole = (dec ? t.slice(0, dec.index) : t).replace(/[.,]/g, "");
  return Number(dec ? `${whole}.${dec[1]}` : whole);
}

/** Turns parsed CSV records into items. A column that is not in the file is left out, so an import never wipes it. */
export function readItems(records: Record<string, string>[]): { items: ItemRow[] } | { error: string } {
  if (!records.length) return { error: "The file has no rows." };
  const headers = Object.keys(records[0]);
  const col = Object.fromEntries(Object.entries(ALIASES).map(([k, names]) => [k, headers.find((h) => names.includes(h.trim().toLowerCase()))]));
  if (!col.name) return { error: "The file needs a column named name (or nama)." };
  const items: ItemRow[] = [];
  for (const [i, r] of records.entries()) {
    const cell = (k: string) => (col[k] ? (r[col[k]!] ?? "").trim().replace(/^'(?=[=+\-@])/, "") : undefined);
    const fail = (what: string) => ({ error: `Row ${i + 2}: ${what}.` });
    const name = cell("name")!;
    if (!name) continue;
    if (name.length > 80) return fail("the name is longer than 80 characters");
    const row: ItemRow = { name };
    const sku = cell("sku");
    if (sku !== undefined) row.sku = sku.slice(0, 40) || null;
    const kind = cell("kind")?.toLowerCase();
    if (kind) row.kind = ["service", "jasa", "layanan"].includes(kind) ? "service" : "product";
    for (const k of ["price", "cost"] as const) {
      const v = cell(k);
      if (!v) continue;
      const n = parseAmount(v);
      if (!(n >= 0)) return fail(`${k} is not a number`);
      row[k] = n;
    }
    for (const k of ["stock", "duration"] as const) {
      const v = cell(k);
      if (v === undefined) continue;
      const n = v === "" ? null : parseAmount(v);
      if (n !== null && !(Number.isInteger(n) && n >= (k === "duration" ? 5 : 0) && n <= (k === "duration" ? 1440 : 1_000_000))) return fail(`${k} is not a valid whole number`);
      row[k] = n;
    }
    const on = cell("active")?.toLowerCase();
    if (on) row.active = !["no", "false", "0", "tidak"].includes(on);
    items.push(row);
  }
  if (items.length > 2000) return { error: "Import at most 2,000 items at a time." };
  return items.length ? { items } : { error: "The file has no rows with a name." };
}
