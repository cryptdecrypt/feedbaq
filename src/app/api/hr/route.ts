import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { audit, guard } from "@/lib/auth";
import { settingsFor } from "@/lib/biz";
import { payslip } from "@/lib/payroll";
import { HOSTED } from "@/lib/plans";

export const runtime = "nodejs";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const ALL = ["cashier", "staff"] as const;
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const id = z.number().int().positive();
const money = z.number().min(0).max(999_999_999_999);
const rows = async <T>(q: ReturnType<typeof sql>) => (await db.execute(q)).rows as T[];
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
const monday = (d: string) => addDays(d, -((new Date(d).getUTCDay() + 6) % 7));
class Rejected extends Error {}

type Pay = { id: number; name: string; base: number; allowance: number; rate: number; penalty: number };
type Totals = { hours: number; claims: number; lateDays: number; unpaid: number; due: number; left: number };

/** What a month would pay one person, from attendance, approved requests and leave. */
async function draft(tx: Pick<typeof db, "execute">, ws: number, u: Pay, month: string, adjustment = 0) {
  const first = `${month}-01`, last = sql`(${first}::date + interval '1 month - 1 day')::date`;
  const [t] = (await tx.execute(sql`SELECT
    (SELECT coalesce(sum(hours),0)::float8 FROM biz_request WHERE user_id = ${u.id} AND type = 'overtime' AND status = 'approved' AND paid_slip IS NULL AND day <= ${last}) AS hours,
    (SELECT coalesce(sum(amount),0)::float8 FROM biz_request WHERE user_id = ${u.id} AND type = 'claim' AND status = 'approved' AND paid_slip IS NULL AND day <= ${last}) AS claims,
    (SELECT count(*)::int FROM biz_attendance WHERE user_id = ${u.id} AND late_min > 0 AND to_char(day,'YYYY-MM') = ${month}) AS "lateDays",
    (SELECT coalesce(sum(least(end_date, ${last}) - greatest(start_date, ${first}::date) + 1),0)::int FROM biz_leave WHERE user_id = ${u.id} AND kind = 'unpaid' AND status = 'approved' AND start_date <= ${last} AND end_date >= ${first}) AS unpaid,
    (SELECT coalesce(sum(installment),0)::float8 FROM biz_request WHERE user_id = ${u.id} AND type = 'loan' AND status = 'approved') AS due,
    (SELECT coalesce(sum(amount),0)::float8 FROM biz_request WHERE user_id = ${u.id} AND type = 'loan' AND status = 'approved')
      - (SELECT coalesce(sum(loan),0)::float8 FROM biz_payslip WHERE user_id = ${u.id}) AS left`)).rows as Totals[];
  const p = payslip({ base: u.base, allowance: u.allowance, overtimeHours: t.hours, overtimeRate: u.rate, claims: t.claims, lateDays: t.lateDays, latePenalty: u.penalty, unpaidDays: t.unpaid, loanDue: t.due, loanLeft: t.left, adjustment });
  return { userId: u.id, name: u.name, base: u.base, allowance: u.allowance, hours: t.hours, claims: t.claims, lateDays: t.lateDays, unpaidDays: t.unpaid, adjustment, ...p };
}
const payCols = sql`id, name, pay_base::float8 AS base, pay_allowance::float8 AS allowance, pay_overtime::float8 AS rate, pay_late::float8 AS penalty`;
const slipCols = sql`id, user_id AS "userId", name, month, detail, total::float8 AS total, loan::float8 AS loan`;

export async function GET(req: Request) {
  const g = await guard("viewer", undefined, ALL);
  if ("res" in g) return g.res;
  const { workspaceId: ws, id: me, role, plans: { crewora: plan } } = g.user;
  const s = (await settingsFor(ws)) as unknown as { timezone: string; currency: string };
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: s.timezone, dateStyle: "short" }).format(new Date());
  const q = new URL(req.url).searchParams;
  const admin = role === "admin", free = HOSTED && plan === "trial";
  const base = { role, today, me, free, currency: s.currency };

  if (q.get("view") === "payroll") {
    const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.get("month") ?? "") ? q.get("month")! : today.slice(0, 7);
    const mine = await rows(sql`SELECT ${slipCols} FROM biz_payslip WHERE user_id = ${me} ORDER BY month DESC LIMIT 12`);
    if (!admin || free) return NextResponse.json({ ...base, month, mine });
    const people = await rows<Pay>(sql`SELECT ${payCols} FROM app_user WHERE workspace_id = ${ws} ORDER BY name`);
    const done = await rows<{ userId: number | null }>(sql`SELECT ${slipCols} FROM biz_payslip WHERE workspace_id = ${ws} AND month = ${month} ORDER BY name`);
    const paid = new Set(done.map((x) => x.userId));
    const drafts = [];
    for (const u of people) if (!paid.has(u.id)) drafts.push(await draft(db, ws, u, month));
    return NextResponse.json({ ...base, month, mine, people, done, drafts });
  }

  const week = monday(day.safeParse(q.get("week")).success ? q.get("week")! : today);
  const end = addDays(week, 6);
  return NextResponse.json({
    ...base, week, days: Array.from({ length: 7 }, (_, i) => addDays(week, i)),
    shifts: await rows(sql`SELECT id, name, start_time AS start, end_time AS "end" FROM biz_work_shift WHERE workspace_id = ${ws} ORDER BY start_time, name`),
    // Everyone sees the whole week, so a swap can be asked for.
    people: await rows(sql`SELECT id, name FROM app_user WHERE workspace_id = ${ws} ORDER BY name`),
    roster: await rows(sql`SELECT user_id AS "userId", to_char(day,'YYYY-MM-DD') AS day, shift_id AS "shiftId" FROM biz_roster WHERE workspace_id = ${ws} AND day BETWEEN ${week} AND ${end}`),
    requests: await rows(sql`SELECT r.id, r.type, r.user_id AS "userId", u.name, to_char(r.day,'YYYY-MM-DD') AS day, r.hours::float8 AS hours, r.amount::float8 AS amount, r.installment::float8 AS installment, r.note, r.status, o.name AS "otherName"
      FROM biz_request r JOIN app_user u ON u.id = r.user_id LEFT JOIN app_user o ON o.id = r.other_user_id
      WHERE r.workspace_id = ${ws} AND (${admin} OR r.user_id = ${me} OR r.other_user_id = ${me}) ORDER BY (r.status = 'pending') DESC, r.id DESC LIMIT 50`),
  });
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("shift.save"), name: z.string().trim().min(1).max(40), start: hhmm, end: hhmm }),
  z.object({ action: z.literal("shift.delete"), id }),
  z.object({ action: z.literal("roster.set"), userId: id, day, shiftId: id.nullable() }),
  z.object({ action: z.literal("roster.copy"), week: day }),
  z.object({ action: z.literal("request.add"), type: z.enum(["overtime", "claim", "loan", "swap"]), day, hours: z.number().min(0.5).max(16).optional(), amount: money.positive().optional(), installment: money.positive().optional(), otherId: id.optional(), note: z.string().trim().max(300).default("") }),
  z.object({ action: z.literal("request.cancel"), id }),
  z.object({ action: z.literal("request.decide"), id, approve: z.boolean() }),
  z.object({ action: z.literal("pay.profile"), userId: id, base: money, allowance: money, rate: money, penalty: money }),
  z.object({ action: z.literal("pay.finalize"), userId: id, month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), adjustment: z.number().min(-999_999_999).max(999_999_999).default(0), expected: z.number() }),
  z.object({ action: z.literal("pay.delete"), id }),
]);
const ADMIN = new Set(["shift.save", "shift.delete", "roster.set", "roster.copy", "request.decide", "pay.profile", "pay.finalize", "pay.delete"]);

export async function POST(req: Request) {
  const g = await guard("viewer", req, ALL);
  if ("res" in g) return g.res;
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Please check the form: some fields are missing or invalid.");
  const b = p.data;
  const { workspaceId: ws, id: me, role, plans: { crewora: plan } } = g.user;
  if (ADMIN.has(b.action) && role !== "admin") return fail("Only an admin can do that.", 403);
  if (b.action.startsWith("pay.") && HOSTED && plan === "trial") return fail("Payroll is part of the paid plans.", 402);
  await settingsFor(ws);
  const ok = () => NextResponse.json({ ok: true });
  const member = async (userId: number) => (await rows(sql`SELECT 1 FROM app_user WHERE id = ${userId} AND workspace_id = ${ws}`)).length > 0;

  if (b.action === "shift.save") {
    const [n] = await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM biz_work_shift WHERE workspace_id = ${ws}`);
    if (n.n >= 20) return fail("20 shifts is the most a shop can have.");
    await db.execute(sql`INSERT INTO biz_work_shift (workspace_id, name, start_time, end_time) VALUES (${ws}, ${b.name}, ${b.start}, ${b.end})`);
    return ok();
  }
  if (b.action === "shift.delete") {
    await db.execute(sql`DELETE FROM biz_work_shift WHERE id = ${b.id} AND workspace_id = ${ws}`);
    return ok();
  }
  if (b.action === "roster.set") {
    if (!(await member(b.userId))) return fail("Not found", 404);
    if (b.shiftId == null) await db.execute(sql`DELETE FROM biz_roster WHERE user_id = ${b.userId} AND day = ${b.day}`);
    else {
      const r = await db.execute(sql`INSERT INTO biz_roster (workspace_id, user_id, day, shift_id) SELECT ${ws}, ${b.userId}, ${b.day}, id FROM biz_work_shift WHERE id = ${b.shiftId} AND workspace_id = ${ws}
        ON CONFLICT (user_id, day) DO UPDATE SET shift_id = excluded.shift_id RETURNING user_id`);
      if (!r.rows.length) return fail("Not found", 404);
    }
    return ok();
  }
  if (b.action === "roster.copy") {
    // Fills only empty days, from the week before.
    const week = monday(b.week);
    await db.execute(sql`INSERT INTO biz_roster (workspace_id, user_id, day, shift_id) SELECT workspace_id, user_id, day + 7, shift_id FROM biz_roster
      WHERE workspace_id = ${ws} AND day BETWEEN ${addDays(week, -7)} AND ${addDays(week, -1)} ON CONFLICT (user_id, day) DO NOTHING`);
    return ok();
  }
  if (b.action === "request.add") {
    if (b.type === "overtime" && b.hours == null) return fail("Enter the hours worked.");
    if ((b.type === "claim" || b.type === "loan") && b.amount == null) return fail("Enter the amount.");
    if (b.type === "loan" && (b.installment == null || b.installment > b.amount!)) return fail("Enter the monthly instalment, no more than the loan.");
    if (b.type === "swap" && (b.otherId == null || b.otherId === me || !(await member(b.otherId)))) return fail("Choose the colleague to swap with.");
    const [n] = await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM biz_request WHERE user_id = ${me} AND status = 'pending'`);
    if (n.n >= 10) return fail("You already have 10 requests waiting.", 429);
    await db.execute(sql`INSERT INTO biz_request (workspace_id, user_id, type, day, hours, amount, installment, other_user_id, note) VALUES (${ws}, ${me}, ${b.type}, ${b.day},
      ${b.type === "overtime" ? b.hours! : null}, ${b.type === "claim" || b.type === "loan" ? b.amount! : null}, ${b.type === "loan" ? b.installment! : null}, ${b.type === "swap" ? b.otherId! : null}, ${b.note})`);
    return ok();
  }
  if (b.action === "request.cancel") {
    const r = await db.execute(sql`UPDATE biz_request SET status = 'cancelled' WHERE id = ${b.id} AND user_id = ${me} AND status = 'pending' RETURNING id`);
    return r.rows.length ? ok() : fail("Only a request that is still waiting can be cancelled.", 409);
  }
  if (b.action === "request.decide") {
    const next = b.approve ? "approved" : "rejected";
    const done = await db.transaction(async (tx) => {
      const [r] = (await tx.execute(sql`UPDATE biz_request SET status = ${next}, decided_by = ${me}, decided_at = now() WHERE id = ${b.id} AND workspace_id = ${ws} AND status = 'pending'
        RETURNING type, user_id AS "userId", other_user_id AS "otherId", to_char(day,'YYYY-MM-DD') AS day`)).rows as { type: string; userId: number; otherId: number | null; day: string }[];
      if (!r) return false;
      if (r.type === "swap" && b.approve && r.otherId) {
        // The two people exchange whatever they have that day, including a day off.
        const have = (await tx.execute(sql`DELETE FROM biz_roster WHERE day = ${r.day} AND user_id IN (${r.userId}, ${r.otherId}) RETURNING user_id AS "userId", shift_id AS "shiftId"`)).rows as { userId: number; shiftId: number }[];
        for (const h of have) await tx.execute(sql`INSERT INTO biz_roster (workspace_id, user_id, day, shift_id) VALUES (${ws}, ${h.userId === r.userId ? r.otherId : r.userId}, ${r.day}, ${h.shiftId})`);
      }
      return true;
    });
    if (!done) return fail("That request was already handled.", 409);
    await audit(me, `request.${next}`, String(b.id));
    return ok();
  }
  if (b.action === "pay.profile") {
    const r = await db.execute(sql`UPDATE app_user SET pay_base = ${b.base}, pay_allowance = ${b.allowance}, pay_overtime = ${b.rate}, pay_late = ${b.penalty} WHERE id = ${b.userId} AND workspace_id = ${ws} RETURNING id`);
    return r.rows.length ? ok() : fail("Not found", 404);
  }
  if (b.action === "pay.delete") {
    const done = await db.transaction(async (tx) => {
      const [x] = (await tx.execute(sql`DELETE FROM biz_payslip WHERE id = ${b.id} AND workspace_id = ${ws} RETURNING expense_id AS "expenseId"`)).rows as { expenseId: number | null }[];
      if (x?.expenseId) await tx.execute(sql`DELETE FROM biz_expense WHERE id = ${x.expenseId} AND workspace_id = ${ws}`);
      return Boolean(x);
    });
    if (!done) return fail("Not found", 404);
    await audit(me, "payslip.removed", String(b.id));
    return ok();
  }
  const out = await db.transaction(async (tx) => {
    // One finalisation at a time per person, so the same overtime or loan cannot be counted twice.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(7423, ${b.userId})`);
    const [u] = (await tx.execute(sql`SELECT ${payCols} FROM app_user WHERE id = ${b.userId} AND workspace_id = ${ws}`)).rows as Pay[];
    if (!u) throw new Rejected("Not found");
    const d = await draft(tx, ws, u, b.month, b.adjustment);
    // The owner confirms the number on screen; if it moved meanwhile, show the new one instead of paying a different amount.
    if (Math.abs(d.total - b.expected) > 0.005) throw new Rejected("The figures changed since you opened the page. Check them and confirm again.");
    const [x] = (await tx.execute(sql`INSERT INTO biz_payslip (workspace_id, user_id, name, month, detail, total, loan) VALUES (${ws}, ${u.id}, ${u.name}, ${b.month}, ${JSON.stringify(d)}::jsonb, ${d.total}, ${d.loan})
      ON CONFLICT (user_id, month) DO NOTHING RETURNING id`)).rows as { id: number }[];
    if (!x) throw new Rejected("This month is already finalised for that person.");
    await tx.execute(sql`UPDATE biz_request SET paid_slip = ${x.id} WHERE user_id = ${u.id} AND type IN ('overtime','claim') AND status = 'approved' AND paid_slip IS NULL AND day <= (${b.month + "-01"}::date + interval '1 month - 1 day')::date`);
    // Wages are a business cost; the loan taken back is not a second one.
    if (d.earned > 0) {
      const [e] = (await tx.execute(sql`INSERT INTO biz_expense (workspace_id, label, amount, spent_on) VALUES (${ws}, ${`Salary ${b.month}: ${u.name}`.slice(0, 80)}, ${d.earned}, (now() AT TIME ZONE (SELECT timezone FROM biz_settings WHERE workspace_id = ${ws}))::date) RETURNING id`)).rows as { id: number }[];
      await tx.execute(sql`UPDATE biz_payslip SET expense_id = ${e.id} WHERE id = ${x.id}`);
    }
    return null;
  }).catch((e) => {
    if (e instanceof Rejected) return e.message;
    console.error("payslip:", (e as Error).message);
    return "The payslip could not be saved. Nothing was changed.";
  });
  if (out) return fail(out, 409);
  await audit(me, "payslip.finalised", `${b.userId} ${b.month}`);
  return ok();
}
