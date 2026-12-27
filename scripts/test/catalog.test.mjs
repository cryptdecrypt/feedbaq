import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAmount, readItems } from "../../src/lib/catalog-csv.ts";

test("amounts in the usual spreadsheet shapes", () => {
  for (const [raw, n] of [["15000", 15000], ["Rp15.000", 15000], ["15,000", 15000], ["15000.00", 15000], ["12,50", 12.5], ["1,234.56", 1234.56], ["1.234.567", 1234567]]) assert.equal(parseAmount(raw), n, raw);
  assert.ok(Number.isNaN(parseAmount("abc")));
});
test("columns that are not in the file are left out", () => {
  assert.deepEqual(readItems([{ nama: "Kopi", harga: "15.000" }]), { items: [{ name: "Kopi", price: 15000 }] });
});
test("an empty stock cell means not tracked; a bad number names the row", () => {
  assert.equal(readItems([{ name: "A", stock: "" }]).items[0].stock, null);
  assert.match(readItems([{ name: "A", price: "x1" }, { name: "B", price: "??" }]).error, /Row 3/);
});
