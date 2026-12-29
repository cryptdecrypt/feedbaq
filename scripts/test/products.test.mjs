import { test } from "node:test";
import assert from "node:assert/strict";
import { PRODUCT_KEYS, PRODUCTS, plansOf, productOfPath, productRedirect } from "../../src/lib/products.ts";

test("every page belongs to at most one product and each product starts on its own page", () => {
  const all = PRODUCT_KEYS.flatMap((p) => PRODUCTS[p].pages);
  assert.equal(new Set(all).size, all.length);
  for (const p of PRODUCT_KEYS) assert.equal(productOfPath(PRODUCTS[p].start), p);
  assert.equal(productOfPath("/billing"), null);
  assert.equal(productOfPath("/api/biz/items"), null);
});
test("a missing subscription means Free", () => {
  assert.deepEqual(plansOf({ kasora: "pro" }), { echora: "trial", kasora: "pro", crewora: "trial" });
  assert.deepEqual(plansOf(null), { echora: "trial", kasora: "trial", crewora: "trial" });
});
test("pages move to their product's subdomain, only when the split is on", () => {
  const r = (host, path) => productRedirect(host, path, "example.com", "app.example.com");
  assert.equal(r("app.example.com", "/pos"), "kasora.example.com");
  assert.equal(r("echora.example.com", "/payroll"), "crewora.example.com");
  assert.equal(r("kasora.example.com", "/pos"), null);
  assert.equal(r("echora.example.com", "/billing"), null);
  assert.equal(r("example.com", "/pos"), null);
  assert.equal(r("kasora.other.test", "/inbox"), null);
  assert.equal(productRedirect("app.example.com", "/pos", "", "app.example.com"), null);
});

test("plan cards list what each plan has, and team size follows Crewora", async () => {
  const { planHighlights, planRows, teamLimit, PLAN_COLS } = await import("../../src/lib/plan-limits.ts");
  for (const p of ["echora", "kasora", "crewora", "all"]) for (const r of planRows(p)) assert.equal(r.length, PLAN_COLS.length + 1, r[0]);
  assert.ok(!planHighlights("crewora", "trial").some((x) => x.startsWith("Payroll")));
  assert.ok(planHighlights("crewora", "starter").some((x) => x.startsWith("Payroll")));
  assert.ok(!planHighlights("kasora", "trial").some((x) => x.startsWith("Pay later")));
  const free = { echora: "trial", kasora: "trial", crewora: "trial" };
  assert.equal(teamLimit(free), 5);
  assert.equal(teamLimit({ ...free, kasora: "pro" }), 10);
  assert.equal(teamLimit({ ...free, crewora: "pro" }), 50);
});

test("All-in-One is cheaper than the three, and dearer than any two", async () => {
  const { usdPlans } = await import("../../src/lib/plan-limits.ts");
  const [e, k, c, all] = ["echora", "kasora", "crewora", "all"].map(usdPlans);
  for (let i = 0; i < 3; i++) for (const key of ["price", "yearly"]) {
    const each = [e[i][key], k[i][key], c[i][key]].sort((a, b) => b - a);
    assert.ok(all[i][key] < each[0] + each[1] + each[2], `${all[i].key} ${key} saves nothing`);
    assert.ok(all[i][key] >= each[0] + each[1], `${all[i].key} ${key} undercuts two products`);
  }
});
