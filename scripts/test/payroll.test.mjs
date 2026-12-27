import assert from "node:assert/strict";
import { test } from "node:test";
import { payslip } from "../../src/lib/payroll.ts";

const base = { base: 2600, allowance: 100, overtimeHours: 2, overtimeRate: 15, claims: 20, lateDays: 1, latePenalty: 10, unpaidDays: 1, loanDue: 500, loanLeft: 300, adjustment: 0 };
test("earnings, deductions and the loan", () => {
  const p = payslip(base);
  assert.deepEqual([p.overtime, p.late, p.unpaid, p.earned, p.loan, p.total], [30, 10, 100, 2640, 300, 2340]);
});
test("pay never goes below zero and a loan never takes more than was earned", () => {
  const p = payslip({ ...base, base: 0, allowance: 0, overtimeHours: 0, claims: 0, unpaidDays: 0, adjustment: -50 });
  assert.deepEqual([p.earned, p.loan, p.total], [0, 0, 0]);
  assert.equal(payslip({ ...base, loanLeft: 9999, loanDue: 9999 }).total, 0);
});
