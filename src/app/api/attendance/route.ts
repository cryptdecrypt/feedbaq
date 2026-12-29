import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { LEAVE_KINDS, type LeaveKind, distanceM, lateMinutes, leaveDays } from "@/lib/attendance";
import { audit, guard } from "@/lib/auth";
import { settingsFor } from "@/lib/biz";
import { csvResponse } from "@/lib/csv";
import { FREE_REPORT_DAYS } from "@/lib/plan-limits";
import { HOSTED } from "@/lib/plans";

export const runtime = "nodejs";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
/** Attendance is for everyone on the team, including the roles that see nothing else. */
const ALL = ["cashier", "staff"] as const;
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const where = { lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional() };

async function context(ws: number, plan: string) {
  const s = (await settingsFor(ws)) as unknown as { timezone: string; work_start: string; late_grace: number; leave_quota: number; shop_lat: number | null; shop_lng: number | null; radius_m: number };
  const free = HOSTED && plan === "trial";
  const local = new Intl.DateTimeFormat("sv-SE", { timeZone: s.timezone, dateStyle: "short", timeStyle: "short" }).format(new Date());
  return { s, free, today: local.slice(0, 10), time: local.slice(11, 16), gps: !free && s.radius_m > 0 && s.shop_lat != null && s.shop_lng != null };
// gps only says whether the shop itself checks location; a branch may check its own.
}
/** When this person should start on a day: the planned shift, then their own time, then the shop's. */
const startOn = async (userId: number, day: string, shop: string) => ((await db.execute(sql`SELECT coalesce(
  (SELECT w.start_time FROM biz_roster r JOIN biz_work_shift w ON w.id = r.shift_id WHERE r.user_id = ${userId} AND r.day = ${day}),
  (SELECT work_start FROM app_user WHERE id = ${userId}), ${shop}) AS t`)).rows[0] as { t: string }).t;
const rows = async <T>(q: ReturnType<typeof sql>) => (await db.execute(q)).rows as T[];
const clock = (col: string, tz: string) => sql`to_char(${sql.raw(col)} AT TIME ZONE ${tz}, 'HH24:MI')`;

export async function GET(req: Request) {
  const g = await guard("viewer", undefined, ALL);
  if ("res" in g) return g.res;
  const { workspaceId: ws, id: me, role, plans: { crewora: plan } } = g.user;
  const c = await context(ws, plan);
  const tz = c.s.timezone, admin = role === "admin";
  const q = new URL(req.url).searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.get("month") ?? "") ? q.get("month")! : c.today.slice(0, 7);
  // Free keeps a week of history in view; nothing is deleted.
  const since = c.free ? sql`(${c.today}::date - ${FREE_REPORT_DAYS - 1}::int)` : sql`(${c.today}::date - 365)`;
  const record = sql`a.user_id, to_char(a.day, 'YYYY-MM-DD') AS day, ${clock("a.clock_in", tz)} AS "in", ${clock("a.clock_out", tz)} AS "out", a.late_min AS late`;

  if (q.get("csv")) {
    if (!admin) return fail("Only an admin can export.", 403);
    if (c.free) return fail("The attendance download is part of the paid plans.", 402);
    const list = await rows<Record<string, unknown>>(sql`SELECT u.name, ${record} FROM biz_attendance a JOIN app_user u ON u.id = a.user_id
      WHERE a.workspace_id = ${ws} AND to_char(a.day, 'YYYY-MM') = ${month} AND a.day >= ${since} ORDER BY a.day, u.name`);
    await audit(me, "business.exported", "attendance");
    return csvResponse(`attendance-${month}.csv`, ["name", "date", "clock_in", "clock_out", "late_minutes"], list.map((x) => [x.name, x.day, x.in, x.out, x.late]));
  }

  const year = c.today.slice(0, 4);
  const leaveCols = sql`l.id, l.kind, to_char(l.start_date,'YYYY-MM-DD') AS start, to_char(l.end_date,'YYYY-MM-DD') AS "end", l.reason, l.status`;
  const [open] = await rows<{ day: string; in: string }>(sql`SELECT to_char(a.day,'YYYY-MM-DD') AS day, ${clock("a.clock_in", tz)} AS "in" FROM biz_attendance a
    WHERE a.user_id = ${me} AND a.clock_out IS NULL AND a.clock_in > now() - interval '20 hours' ORDER BY a.clock_in DESC LIMIT 1`);
  const [used] = await rows<{ n: number }>(sql`SELECT coalesce(sum(end_date - start_date + 1),0)::int AS n FROM biz_leave
    WHERE user_id = ${me} AND kind = 'annual' AND status = 'approved' AND to_char(start_date,'YYYY') = ${year}`);
  const [branch] = await rows(sql`SELECT 1 FROM app_user u JOIN biz_branch b ON b.id = u.branch_id WHERE u.id = ${me} AND b.radius_m > 0 AND b.lat IS NOT NULL`);
  const out: Record<string, unknown> = {
    role, today: c.today, month, free: c.free, gps: c.gps || (!c.free && Boolean(branch)), open: open ?? null,
    settings: { timezone: tz, workStart: c.s.work_start, grace: c.s.late_grace, quota: c.s.leave_quota, lat: c.s.shop_lat, lng: c.s.shop_lng, radius: c.s.radius_m },
    used: used.n,
    mine: await rows(sql`SELECT ${record} FROM biz_attendance a WHERE a.user_id = ${me} AND a.day >= ${since} ORDER BY a.day DESC LIMIT 31`),
    leaves: await rows(sql`SELECT ${leaveCols} FROM biz_leave l WHERE l.user_id = ${me} ORDER BY l.start_date DESC LIMIT 20`),
  };
  if (admin) {
    out.team = await rows(sql`SELECT u.id, u.name, u.job_title AS "jobTitle", ${clock("a.clock_in", tz)} AS "in", ${clock("a.clock_out", tz)} AS "out", a.late_min AS late,
        (SELECT kind FROM biz_leave l WHERE l.user_id = u.id AND l.status = 'approved' AND ${c.today}::date BETWEEN l.start_date AND l.end_date LIMIT 1) AS leave
      FROM app_user u LEFT JOIN biz_attendance a ON a.user_id = u.id AND a.day = ${c.today}::date WHERE u.workspace_id = ${ws} ORDER BY u.name`);
    out.requests = await rows(sql`SELECT ${leaveCols}, u.name FROM biz_leave l JOIN app_user u ON u.id = l.user_id
      WHERE l.workspace_id = ${ws} AND (l.status = 'pending' OR (l.status = 'approved' AND l.end_date >= ${c.today}::date)) ORDER BY (l.status = 'pending') DESC, l.start_date LIMIT 50`);
    out.recap = await rows(sql`SELECT u.id, u.name, count(a.id)::int AS days, count(a.id) FILTER (WHERE a.late_min > 0)::int AS "lateDays", coalesce(sum(a.late_min),0)::int AS "lateMinutes",
        count(a.id) FILTER (WHERE a.clock_out IS NULL)::int AS "noOut",
        (SELECT coalesce(sum(least(end_date, (${month + "-01"}::date + interval '1 month - 1 day')::date) - greatest(start_date, ${month + "-01"}::date) + 1),0)::int FROM biz_leave l
          WHERE l.user_id = u.id AND l.status = 'approved' AND l.start_date <= (${month + "-01"}::date + interval '1 month - 1 day')::date AND l.end_date >= ${month + "-01"}::date) AS "leaveDays"
      FROM app_user u LEFT JOIN biz_attendance a ON a.user_id = u.id AND to_char(a.day,'YYYY-MM') = ${month} AND a.day >= ${since}
      WHERE u.workspace_id = ${ws} GROUP BY u.id, u.name ORDER BY u.name`);
  }
  return NextResponse.json(out);
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("clock.in"), ...where }),
  z.object({ action: z.literal("clock.out"), ...where }),
  z.object({ action: z.literal("leave.request"), kind: z.enum(Object.keys(LEAVE_KINDS) as [LeaveKind, ...LeaveKind[]]), start: day, end: day, reason: z.string().trim().max(300).default("") }),
  z.object({ action: z.literal("leave.cancel"), id: z.number().int().positive() }),
  z.object({ action: z.literal("leave.decide"), id: z.number().int().positive(), approve: z.boolean() }),
  z.object({ action: z.literal("attendance.fix"), userId: z.number().int().positive(), day, in: hhmm, out: hhmm.nullable() }),
  z.object({ action: z.literal("settings.save"), workStart: hhmm, grace: z.number().int().min(0).max(180), quota: z.number().int().min(0).max(365), radius: z.number().int().min(0).max(5000), lat: z.number().min(-90).max(90).nullable(), lng: z.number().min(-180).max(180).nullable() }),
]);
const ADMIN = new Set(["leave.decide", "attendance.fix", "settings.save"]);

export async function POST(req: Request) {
  const g = await guard("viewer", req, ALL);
  if ("res" in g) return g.res;
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Please check the form: some fields are missing or invalid.");
  const b = p.data;
  const { workspaceId: ws, id: me, role, plans: { crewora: plan } } = g.user;
  if (ADMIN.has(b.action) && role !== "admin") return fail("Only an admin can do that.", 403);
  const c = await context(ws, plan);
  const ok = () => NextResponse.json({ ok: true });

  if (b.action === "clock.in" || b.action === "clock.out") {
    // Someone assigned to a branch is measured against that branch.
    const [br] = await rows<{ lat: number | null; lng: number | null; radius: number }>(sql`SELECT b.lat, b.lng, b.radius_m AS radius FROM app_user u JOIN biz_branch b ON b.id = u.branch_id WHERE u.id = ${me}`);
    const own = br && br.lat != null && br.lng != null && br.radius > 0;
    const spot = own ? { lat: br.lat!, lng: br.lng!, radius: br.radius } : c.gps ? { lat: c.s.shop_lat!, lng: c.s.shop_lng!, radius: c.s.radius_m } : null;
    if (spot && !c.free) {
      if (b.lat == null || b.lng == null) return fail("Allow location access to clock in or out at this shop.", 403);
      // The position is only measured, never stored. It comes from the device, so treat it as a deterrent, not proof.
      const d = distanceM(spot, { lat: b.lat, lng: b.lng });
      if (d > spot.radius) return fail(`You are about ${d} m from the shop. You can clock in within ${spot.radius} m.`, 403);
    }
    if (b.action === "clock.out") {
      const r = await db.execute(sql`UPDATE biz_attendance SET clock_out = now() WHERE id = (SELECT id FROM biz_attendance
        WHERE user_id = ${me} AND clock_out IS NULL AND clock_in > now() - interval '20 hours' ORDER BY clock_in DESC LIMIT 1) RETURNING id`);
      return r.rows.length ? ok() : fail("You have not clocked in.", 409);
    }
    const start = await startOn(me, c.today, c.s.work_start);
    const r = await db.execute(sql`INSERT INTO biz_attendance (workspace_id, user_id, day, clock_in, late_min)
      VALUES (${ws}, ${me}, ${c.today}, now(), ${lateMinutes(c.time, start, c.s.late_grace)}) ON CONFLICT (user_id, day) DO NOTHING RETURNING id`);
    return r.rows.length ? ok() : fail("You already clocked in today.", 409);
  }

  if (b.action === "leave.request") {
    const days = leaveDays(b.start, b.end);
    if (days < 1 || days > 60) return fail("Choose an end date on or after the start date, at most 60 days.");
    const out = await db.transaction(async (tx) => {
      // One request at a time per person, so two taps cannot both pass the checks.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(7422, ${me})`);
      const clash = await tx.execute(sql`SELECT 1 FROM biz_leave WHERE user_id = ${me} AND status IN ('pending','approved') AND start_date <= ${b.end} AND end_date >= ${b.start} LIMIT 1`);
      if (clash.rows.length) return "You already have leave on some of these days.";
      if (b.kind === "annual") {
        const [u] = (await tx.execute(sql`SELECT coalesce(sum(end_date - start_date + 1),0)::int AS n FROM biz_leave
          WHERE user_id = ${me} AND kind = 'annual' AND status IN ('pending','approved') AND to_char(start_date,'YYYY') = ${b.start.slice(0, 4)}`)).rows as { n: number }[];
        if (u.n + days > c.s.leave_quota) return `Not enough annual leave: ${Math.max(0, c.s.leave_quota - u.n)} days left in ${b.start.slice(0, 4)}.`;
      }
      await tx.execute(sql`INSERT INTO biz_leave (workspace_id, user_id, kind, start_date, end_date, reason) VALUES (${ws}, ${me}, ${b.kind}, ${b.start}, ${b.end}, ${b.reason})`);
      return null;
    });
    return out ? fail(out, 409) : ok();
  }
  if (b.action === "leave.cancel") {
    const r = await db.execute(sql`UPDATE biz_leave SET status = 'cancelled' WHERE id = ${b.id} AND user_id = ${me} AND status = 'pending' RETURNING id`);
    return r.rows.length ? ok() : fail("Only a request that is still waiting can be cancelled.", 409);
  }
  if (b.action === "leave.decide") {
    const next = b.approve ? "approved" : "rejected";
    // An approved leave can still be turned down later; a cancelled one stays cancelled.
    const r = await db.execute(sql`UPDATE biz_leave SET status = ${next}, decided_by = ${me}, decided_at = now()
      WHERE id = ${b.id} AND workspace_id = ${ws} AND (status = 'pending' OR (status = 'approved' AND ${!b.approve})) RETURNING id`);
    if (!r.rows.length) return fail("That request was already handled.", 409);
    await audit(me, `leave.${next}`, String(b.id));
    return ok();
  }
  if (b.action === "attendance.fix") {
    if (!(await rows(sql`SELECT 1 FROM app_user WHERE id = ${b.userId} AND workspace_id = ${ws}`)).length) return fail("Not found", 404);
    if (b.day > c.today) return fail("Attendance cannot be entered for a future day.");
    const tz = c.s.timezone;
    const at = (t: string) => sql`((${`${b.day} ${t}`}::timestamp) AT TIME ZONE ${tz})`;
    // An end time earlier than the start means the shift ran past midnight.
    const end = b.out == null ? sql`NULL` : b.out < b.in ? sql`(${at(b.out)} + interval '1 day')` : at(b.out);
    const late = lateMinutes(b.in, await startOn(b.userId, b.day, c.s.work_start), c.s.late_grace);
    await db.execute(sql`INSERT INTO biz_attendance (workspace_id, user_id, day, clock_in, clock_out, late_min) VALUES (${ws}, ${b.userId}, ${b.day}, ${at(b.in)}, ${end}, ${late})
      ON CONFLICT (user_id, day) DO UPDATE SET clock_in = excluded.clock_in, clock_out = excluded.clock_out, late_min = excluded.late_min`);
    await audit(me, "attendance.fixed", `${b.userId} ${b.day}`);
    return ok();
  }
  if (b.radius > 0 && c.free) return fail("The location check is part of the paid plans.", 402);
  if (b.radius > 0 && (b.lat == null || b.lng == null)) return fail("Set the shop location before turning on the location check.");
  await db.execute(sql`UPDATE biz_settings SET work_start = ${b.workStart}, late_grace = ${b.grace}, leave_quota = ${b.quota}, radius_m = ${b.radius}, shop_lat = ${b.lat}, shop_lng = ${b.lng} WHERE workspace_id = ${ws}`);
  return ok();
}
