import assert from "node:assert/strict";
import { test } from "node:test";
import { distanceM, lateMinutes, leaveDays } from "../../src/lib/attendance.ts";

test("leave counts both ends, across a month", () => {
  assert.equal(leaveDays("2026-12-20", "2026-12-20"), 1);
  assert.equal(leaveDays("2026-12-30", "2027-01-02"), 4);
});
test("late only after the grace period", () => {
  assert.equal(lateMinutes("09:10", "09:00", 10), 0);
  assert.equal(lateMinutes("09:11", "09:00", 10), 11);
  assert.equal(lateMinutes("08:45", "09:00", 0), 0);
});
test("distance in metres", () => {
  const shop = { lat: -6.4025, lng: 106.7942 };
  assert.equal(distanceM(shop, shop), 0);
  assert.ok(Math.abs(distanceM(shop, { lat: -6.4034, lng: 106.7942 }) - 100) < 3);
});
