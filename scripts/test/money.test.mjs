import assert from "node:assert/strict";
import { test } from "node:test";
import { PAID_PLANS, applyPurchase, isDowngrade } from "../../src/lib/midtrans-plans.ts";

const DAY = 86_400_000, now = Date.UTC(2026, 0, 1);
const running = (plan, days) => ({ plan, until: now + days * DAY });

test("first or expired purchase starts today", () => {
  assert.deepEqual(applyPurchase(null, "pro", 30, now), { plan: "pro", until: now + 30 * DAY, days: 30 });
  assert.equal(applyPurchase(running("business", -1), "starter", 30, now).plan, "starter");
});
test("same plan adds days", () => assert.equal(applyPurchase(running("pro", 10), "pro", 30, now).until, now + 40 * DAY));
test("upgrade converts the remaining days by price", () => {
  const r = applyPurchase(running("starter", 30), "pro", 30, now);
  assert.equal(r.plan, "pro");
  assert.equal(r.until, Math.round(now + 30 * DAY * (PAID_PLANS.starter.month / PAID_PLANS.pro.month) + 30 * DAY));
});
test("a late lower-plan payment becomes days of the current plan", () => {
  assert.ok(isDowngrade(running("pro", 5), "starter", now));
  const r = applyPurchase(running("pro", 5), "starter", 30, now);
  assert.equal(r.plan, "pro");
  assert.equal(r.days, Math.floor(30 / (PAID_PLANS.pro.month / PAID_PLANS.starter.month)));
});
