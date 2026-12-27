/** One month's pay. Income tax and social insurance are not calculated. */
export type PayInput = { base: number; allowance: number; overtimeHours: number; overtimeRate: number; claims: number; lateDays: number; latePenalty: number; unpaidDays: number; loanDue: number; loanLeft: number; adjustment: number };

const round = (n: number) => Math.round(n * 100) / 100;

export function payslip(i: PayInput) {
  const overtime = round(i.overtimeHours * i.overtimeRate);
  const late = round(i.lateDays * i.latePenalty);
  // An unpaid day costs one of 26 working days of the base salary.
  const unpaid = round(Math.min(i.base, (i.base / 26) * i.unpaidDays));
  const earned = round(i.base + i.allowance + overtime + i.claims - late - unpaid + i.adjustment);
  // A loan instalment never takes more than what is still owed, or more than was earned.
  const loan = round(Math.max(0, Math.min(i.loanDue, i.loanLeft, earned)));
  return { overtime, late, unpaid, earned: Math.max(0, earned), loan, total: round(Math.max(0, earned - loan)) };
}
