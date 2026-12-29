import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { audit, guard } from "@/lib/auth";
import { csvResponse } from "@/lib/csv";
import { ITEM_HEAD } from "@/lib/catalog-csv";
import { SALES_HEAD, salesRows } from "@/lib/exports";
import { overview } from "@/lib/overview";
import { isGoogleReviewUrl } from "@/lib/google-review";
import { FREE_REPORT_DAYS } from "@/lib/plan-limits";
import { HOSTED, bizLimit, bizUsage } from "@/lib/plans";
import { BOOKING_STATUS, METHODS, OWED, SALE_METHODS, drawerCash, ensureBiz, settingsFor, slotTaken } from "@/lib/biz";
import { totals } from "@/lib/totals";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ res: string }> };

const text = (max: number) => z.string().trim().max(max);
const opt = (max: number) => text(max).optional().transform((v) => v || null);
const money = z.number().min(0).max(999_999_999_999);
const id = z.coerce.number().int().positive();
const local = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("item.save"), id: id.optional(), name: text(80).min(1), sku: opt(40), kind: z.enum(["product", "service"]), price: money, cost: money.default(0), stock: z.number().int().min(0).max(1_000_000).nullable().default(null), duration: z.number().int().min(5).max(1440).nullable().default(null), stockWas: z.number().int().nullable().optional(), active: z.boolean().default(true),
    // A small JPEG made by the browser: a data address replaces the photo, null removes it, absent leaves it.
    photo: z.string().max(300_000).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/).nullable().optional() }),
  z.object({ action: z.literal("receipt.save"), header: text(120).default(""), footer: text(200).default(""), width: z.enum(["58", "80"]), showAddress: z.boolean().default(true), showPhone: z.boolean().default(false), showStaff: z.boolean().default(true),
    logo: z.string().max(300_000).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/).nullable().optional() }),
  z.object({ action: z.literal("branch.save"), id: id.optional(), name: text(60).min(1), address: opt(200), lat: z.number().min(-90).max(90).nullable().default(null), lng: z.number().min(-180).max(180).nullable().default(null), radius: z.number().int().min(0).max(5000).default(0) }),
  z.object({ action: z.literal("branch.delete"), id }),
  z.object({ action: z.literal("item.import"), items: z.array(z.object({ name: text(80).min(1), sku: text(40).nullable().optional(), kind: z.enum(["product", "service"]).optional(), price: money.optional(), cost: money.optional(), stock: z.number().int().min(0).max(1_000_000).nullable().optional(), duration: z.number().int().min(5).max(1440).nullable().optional(), active: z.boolean().optional() })).min(1).max(2000) }),
  z.object({ action: z.literal("customer.save"), id: id.optional(), name: text(80).min(1), phone: opt(30), email: opt(120), notes: opt(1000) }),
  z.object({ action: z.literal("customer.delete"), id }),
  z.object({ action: z.literal("sale.create"), ref: text(64).min(8), customerId: id.nullable().default(null), discount: money.default(0), method: z.enum(SALE_METHODS), paid: money, expected: money.optional(), staff: opt(60), bookingId: id.nullable().default(null), holdId: id.nullable().default(null), lines: z.array(z.object({ itemId: id, qty: z.number().int().min(1).max(10_000) })).min(1).max(100) }),
  z.object({ action: z.literal("sale.void"), id }),
  z.object({ action: z.literal("payment.add"), ref: text(64).min(8), saleId: id, amount: money.positive(), method: z.enum(METHODS) }),
  z.object({ action: z.literal("shift.open"), cash: money }),
  z.object({ action: z.literal("shift.close"), counted: money, note: opt(200) }),
  z.object({ action: z.literal("cash.move"), ref: text(64).min(8), amount: z.number().min(-999_999_999_999).max(999_999_999_999).refine((n) => n !== 0), label: text(80).min(1) }),
  z.object({ action: z.literal("hold.save"), id: id.nullable().default(null), discount: money.default(0), staff: opt(60), bookingId: id.nullable().default(null), name: text(60).min(1), customerId: id.nullable().default(null), lines: z.array(z.object({ itemId: id, qty: z.number().int().min(1).max(10_000) })).min(1).max(100) }),
  z.object({ action: z.literal("hold.delete"), id }),
  z.object({ action: z.literal("booking.create"), customerId: id.nullable().default(null), itemId: id.nullable().default(null), staff: opt(60), starts: local, duration: z.number().int().min(5).max(1440), note: opt(500), force: z.boolean().default(false) }),
  z.object({ action: z.literal("booking.status"), id, status: z.enum(BOOKING_STATUS) }),
  z.object({ action: z.literal("expense.add"), label: text(80).min(1), amount: money, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  z.object({ action: z.literal("expense.delete"), id }),
  z.object({ action: z.literal("settings.save"), businessName: text(80).min(1), currency: z.enum(["USD", "EUR", "GBP", "AUD", "SGD", "MYR", "IDR"]), timezone: z.enum(["UTC", "Europe/London", "Europe/Berlin", "America/New_York", "America/Chicago", "America/Los_Angeles", "Australia/Sydney", "Asia/Tokyo", "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Asia/Kuala_Lumpur", "Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"]), phone: opt(30), address: opt(200), googleUrl: opt(300), bookingOpen: z.boolean(), taxPct: z.number().min(0).max(30).default(0), servicePct: z.number().min(0).max(30).default(0), capacity: z.number().int().min(1).max(50), openTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), closeTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }),
]);
/** What the cashier role may look at and do. Everything else is refused. */
const CASHIER_VIEWS = new Set(["items", "customers", "customer", "sales", "receipt", "holds", "shift", "bookings", "booking", "history", "receipt-design"]);
const CASHIER_ACTIONS = new Set(["sale.create", "payment.add", "shift.open", "shift.close", "cash.move", "hold.save", "hold.delete", "customer.save", "booking.create", "booking.status"]);
const ADMIN = new Set(["receipt.save", "branch.save", "branch.delete", "item.save", "item.import", "customer.delete", "sale.void", "expense.add", "expense.delete", "settings.save"]);
const logo = async (ws: number) => ((await db.execute(sql`SELECT receipt_logo FROM biz_settings WHERE workspace_id = ${ws}`)).rows[0] as { receipt_logo: string | null } | undefined)?.receipt_logo ?? null;
/** Thrown inside a transaction so that everything written so far is rolled back. */
class Rejected extends Error {}
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(req: Request, ctx: Ctx) {
  const g = await guard("viewer", undefined, ["cashier"]);
  if ("res" in g) return g.res;
  const { res } = await ctx.params;
  const cashier = g.user.role === "cashier";
  if (cashier && !CASHIER_VIEWS.has(res)) return fail("Forbidden", 403);
  const ws = g.user.workspaceId;
  const s = await settingsFor(ws);
  const q = new URL(req.url).searchParams;
  const rows = async (query: ReturnType<typeof sql>) => (await db.execute(query)).rows;
  // Self-hosted installs have no plans, so nothing is held back.
  const free = HOSTED && g.user.plans.kasora === "trial";
  const base = { settings: s, role: g.user.role, free };
  switch (res) {
    case "items":
      return NextResponse.json({ ...base, salesCap: bizLimit(g.user.plans.kasora, "sales"), salesUsed: (await bizUsage(ws)).sales, items: await rows(sql`SELECT id, name, sku, kind, price::float8 AS price, ${cashier ? sql`0` : sql`cost`}::float8 AS cost, stock, duration_min, active,
        (SELECT floor(extract(epoch FROM updated_at))::float8 FROM biz_item_photo p WHERE p.item_id = biz_item.id) AS photo FROM biz_item WHERE workspace_id = ${ws} ORDER BY active DESC, name LIMIT 5000`) });
    case "customers": {
      const like = `%${(q.get("q") ?? "").slice(0, 60).replace(/[%_\\]/g, "\\$&")}%`;
      return NextResponse.json({ ...base, customers: await rows(sql`SELECT c.id, c.name, c.phone, c.email, c.notes,
          (SELECT coalesce(sum(total),0)::float8 FROM biz_sale x WHERE x.customer_id = c.id AND x.voided_at IS NULL) AS spent,
          (SELECT count(*)::int FROM biz_sale x WHERE x.customer_id = c.id AND x.voided_at IS NULL) AS visits,
          (SELECT coalesce(sum(${OWED}),0)::float8 FROM biz_sale x WHERE x.customer_id = c.id) AS owed,
          (SELECT max(starts_at) FROM biz_booking b WHERE b.customer_id = c.id) AS last_booking
        FROM biz_customer c WHERE c.workspace_id = ${ws} AND (c.name ILIKE ${like} OR coalesce(c.phone,'') ILIKE ${like}) ORDER BY c.name LIMIT 500`) });
    }
    case "sales":
      return NextResponse.json({ ...base, sales: await rows(sql`SELECT x.id, x.number, x.total::float8 AS total, x.method, x.voided_at, x.created_at, c.name AS customer, ${OWED} AS owed
        FROM biz_sale x LEFT JOIN biz_customer c ON c.id = x.customer_id WHERE x.workspace_id = ${ws} ORDER BY x.id DESC LIMIT 20`) });
    case "receipt": {
      const sid = Number(q.get("id")) || 0;
      const [sale] = await rows(sql`SELECT x.id, x.number, x.total::float8 AS total, x.paid::float8 AS paid, x.discount::float8 AS discount, x.tax::float8 AS tax,
        x.service::float8 AS service, x.method, x.staff, x.created_at, c.phone, ${OWED} AS owed
        FROM biz_sale x LEFT JOIN biz_customer c ON c.id = x.customer_id WHERE x.id = ${sid} AND x.workspace_id = ${ws}`);
      if (!sale) return fail("Not found", 404);
      return NextResponse.json({ ...base, sale, design: (s as { receipt?: unknown }).receipt ?? null, logo: free ? null : await logo(ws), lines: await rows(sql`SELECT name, qty, price::float8 AS price FROM biz_sale_line WHERE sale_id = ${sid} ORDER BY id`) });
    }
    case "receipt-design":
      return NextResponse.json({ ...base, design: (s as { receipt?: unknown }).receipt ?? null, logo: await logo(ws) });
    case "holds":
      return NextResponse.json({ ...base, holds: await rows(sql`SELECT h.id, h.name, h.lines, h.created_at, h.customer_id, h.discount::float8 AS discount, h.staff, h.booking_id, c.name AS customer, c.phone
        FROM biz_hold h LEFT JOIN biz_customer c ON c.id = h.customer_id WHERE h.workspace_id = ${ws} ORDER BY h.id DESC LIMIT 100`) });
    case "shift": {
      const [open] = await rows(sql`SELECT s.id, s.opened_at, s.open_cash::float8 AS open_cash, u.name AS by FROM biz_shift s LEFT JOIN app_user u ON u.id = s.user_id
        WHERE s.workspace_id = ${ws} AND s.closed_at IS NULL`) as { id: number }[];
      return NextResponse.json({ ...base,
        open: open ? { ...open, expected: await drawerCash(db, open.id), moves: await rows(sql`SELECT id, amount::float8 AS amount, label FROM biz_cash WHERE shift_id = ${open.id} ORDER BY id DESC LIMIT 20`) } : null });
    }
    case "booking": {
      const [b] = await rows(sql`SELECT b.id, b.item_id, b.customer_id, b.staff, b.status, c.name AS customer, c.phone
        FROM biz_booking b LEFT JOIN biz_customer c ON c.id = b.customer_id WHERE b.id = ${Number(q.get("id")) || 0} AND b.workspace_id = ${ws}`);
      return b ? NextResponse.json({ ...base, booking: b }) : fail("Not found", 404);
    }
    case "bookings": {
      const day = /^\d{4}-\d{2}-\d{2}$/.test(q.get("day") ?? "") ? q.get("day")! : null;
      return NextResponse.json({ ...base, bookings: await rows(sql`SELECT b.id, b.starts_at, b.duration_min, b.status, b.staff, b.note, b.source, c.name AS customer, c.phone, i.name AS service
        FROM biz_booking b LEFT JOIN biz_customer c ON c.id = b.customer_id LEFT JOIN biz_item i ON i.id = b.item_id
        WHERE b.workspace_id = ${ws} AND ${day ? sql`(b.starts_at AT TIME ZONE ${s.timezone})::date = ${day}::date` : sql`((b.starts_at >= now() - interval '2 hours' AND b.status = 'booked') OR (b.status = 'done' AND (b.starts_at AT TIME ZONE ${s.timezone})::date = (now() AT TIME ZONE ${s.timezone})::date))`}
        ORDER BY b.starts_at LIMIT 200`) });
    }
    case "report": {
      const days = Math.min(Math.max(Number(q.get("days")) || 30, 1), free ? FREE_REPORT_DAYS : 366);
      const from = sql`((now() AT TIME ZONE ${s.timezone})::date - ${days - 1}::int)`;
      const sold = sql`x.workspace_id = ${ws} AND x.voided_at IS NULL AND (x.created_at AT TIME ZONE ${s.timezone})::date >= ${from}`;
      const [sum] = await rows(sql`SELECT count(*)::int AS sales, coalesce(sum(total),0)::float8 AS revenue, coalesce(sum(cost_total),0)::float8 AS cost, coalesce(sum(tax),0)::float8 AS tax, coalesce(sum(service),0)::float8 AS service FROM biz_sale x WHERE ${sold}`);
      const [exp] = await rows(sql`SELECT coalesce(sum(amount),0)::float8 AS expenses FROM biz_expense WHERE workspace_id = ${ws} AND spent_on >= ${from}`);
      return NextResponse.json({
        ...base, ...sum, ...exp,
        byMethod: await rows(sql`SELECT method, count(*)::int AS n, sum(total)::float8 AS amount FROM biz_sale x WHERE ${sold} GROUP BY method ORDER BY amount DESC`),
        daily: await rows(sql`SELECT to_char((x.created_at AT TIME ZONE ${s.timezone})::date, 'YYYY-MM-DD') AS day, sum(total)::float8 AS revenue FROM biz_sale x WHERE ${sold} GROUP BY 1 ORDER BY 1`),
        top: await rows(sql`SELECT l.name, sum(l.qty)::int AS qty, sum(l.qty * l.price)::float8 AS amount FROM biz_sale_line l JOIN biz_sale x ON x.id = l.sale_id WHERE ${sold} GROUP BY l.name ORDER BY amount DESC LIMIT 5`),
        low: await rows(sql`SELECT name, stock FROM biz_item WHERE workspace_id = ${ws} AND active AND stock IS NOT NULL AND stock <= 5 ORDER BY stock LIMIT 10`),
        owed: (await rows(sql`SELECT coalesce(sum(${OWED}),0)::float8 AS n FROM biz_sale x WHERE x.workspace_id = ${ws}`))[0].n,
        byBranch: await rows(sql`SELECT b.name, count(*)::int AS n, sum(x.total)::float8 AS amount FROM biz_sale x JOIN biz_branch b ON b.id = x.branch_id WHERE ${sold} GROUP BY b.name ORDER BY amount DESC`),
        byStaff: await rows(sql`SELECT x.staff, count(*)::int AS n, sum(total)::float8 AS amount FROM biz_sale x WHERE ${sold} AND x.staff IS NOT NULL GROUP BY x.staff ORDER BY amount DESC LIMIT 20`),
        shifts: await rows(sql`SELECT s.id, s.opened_at, s.closed_at, s.counted_cash::float8 AS counted, s.expected_cash::float8 AS expected, s.note, u.name AS by
          FROM biz_shift s LEFT JOIN app_user u ON u.id = s.user_id WHERE s.workspace_id = ${ws} AND s.closed_at IS NOT NULL AND (s.closed_at AT TIME ZONE ${s.timezone})::date >= ${from} ORDER BY s.id DESC LIMIT 30`),
        expenseList: await rows(sql`SELECT id, label, amount::float8 AS amount, to_char(spent_on, 'YYYY-MM-DD') AS date FROM biz_expense WHERE workspace_id = ${ws} AND spent_on >= ${from}
          AND (${g.user.role === "admin"} OR id NOT IN (SELECT expense_id FROM biz_payslip WHERE workspace_id = ${ws} AND expense_id IS NOT NULL)) ORDER BY spent_on DESC, id DESC LIMIT 50`),
      });
    }
    case "settings":
      return NextResponse.json(base);
    case "home": {
      const today = sql`(now() AT TIME ZONE ${s.timezone})::date`;
      const [sum] = await rows(sql`SELECT
        (SELECT count(*)::int FROM biz_sale WHERE workspace_id=${ws} AND voided_at IS NULL AND (created_at AT TIME ZONE ${s.timezone})::date = ${today}) AS sales,
        (SELECT coalesce(sum(total),0)::float8 FROM biz_sale WHERE workspace_id=${ws} AND voided_at IS NULL AND (created_at AT TIME ZONE ${s.timezone})::date = ${today}) AS revenue,
        (SELECT count(*)::int FROM feedback WHERE workspace_id=${ws} AND decision IN ('escalate','reply') AND workflow='new') AS todo,
        (SELECT count(*)::int FROM feedback WHERE workspace_id=${ws}) AS reviews,
        (SELECT count(*)::int FROM biz_item WHERE workspace_id=${ws}) AS items,
        (SELECT count(*)::int FROM biz_customer WHERE workspace_id=${ws}) AS customers,
        (SELECT count(*)::int FROM biz_sale WHERE workspace_id=${ws}) AS "allSales"`);
      return NextResponse.json({
        ...base, ...sum, ...(await overview(ws, s.timezone)),
        bookings: await rows(sql`SELECT b.id, b.starts_at, b.staff, c.name AS customer, i.name AS service FROM biz_booking b
          LEFT JOIN biz_customer c ON c.id=b.customer_id LEFT JOIN biz_item i ON i.id=b.item_id
          WHERE b.workspace_id=${ws} AND b.status='booked' AND (b.starts_at AT TIME ZONE ${s.timezone})::date = ${today} ORDER BY b.starts_at LIMIT 20`),
        low: await rows(sql`SELECT name, stock FROM biz_item WHERE workspace_id=${ws} AND active AND stock IS NOT NULL AND stock <= 5 ORDER BY stock LIMIT 5`),
      });
    }
    case "history": {
      const cid = Number(q.get("id")) || 0;
      return NextResponse.json({ ...base,
        sales: await rows(sql`SELECT x.id, x.number, x.total::float8 AS total, x.created_at, x.voided_at, ${OWED} AS owed,
          (SELECT string_agg(qty || ' x ' || name, ', ') FROM biz_sale_line l WHERE l.sale_id = x.id) AS items
          FROM biz_sale x WHERE x.workspace_id=${ws} AND x.customer_id=${cid} ORDER BY (${OWED} > 0) DESC, x.id DESC LIMIT 30`),
        bookings: await rows(sql`SELECT b.id, b.starts_at, b.status, i.name AS service FROM biz_booking b LEFT JOIN biz_item i ON i.id=b.item_id
          WHERE b.workspace_id=${ws} AND b.customer_id=${cid} ORDER BY b.starts_at DESC LIMIT 20`) });
    }
    case "export": {
      if (g.user.role !== "admin") return fail("Only an admin can export.", 403);
      await audit(g.user.id, "business.exported", q.get("kind") ?? "");
      if (q.get("kind") === "items") {
        const list = await rows(sql`SELECT name, sku, kind, price::float8 AS price, cost::float8 AS cost, stock, duration_min, active FROM biz_item WHERE workspace_id=${ws} ORDER BY name`);
        return csvResponse("products.csv", ITEM_HEAD, list.map((x) => [x.name, x.sku, x.kind, x.price, x.cost, x.stock, x.duration_min, x.active ? "yes" : "no"]));
      }
      if (q.get("kind") === "customers") {
        const list = await rows(sql`SELECT name, phone, email, notes, to_char(created_at AT TIME ZONE ${s.timezone}, 'YYYY-MM-DD') AS added FROM biz_customer WHERE workspace_id=${ws} ORDER BY name`);
        return csvResponse("customers.csv", ["name", "phone", "email", "notes", "added"], list.map((x) => [x.name, x.phone, x.email, x.notes, x.added]));
      }
      if (free) return fail("Downloading sales is part of the paid plans.", 402);
      return csvResponse("sales.csv", SALES_HEAD, await salesRows(ws, s.timezone));
    }
    default:
      return fail("Not found", 404);
  }
}

export async function POST(req: Request) {
  const g = await guard("editor", req, ["cashier"]);
  if ("res" in g) return g.res;
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Please check the form: some fields are missing or invalid.");
  const b = p.data;
  if (g.user.role === "cashier" && !CASHIER_ACTIONS.has(b.action)) return fail("Your role cannot do that.", 403);
  if (ADMIN.has(b.action) && g.user.role !== "admin") return fail("Only an admin can do that.", 403);
  const ws = g.user.workspaceId;
  await ensureBiz();
  const s = await settingsFor(ws);
  // Ids sent by the client must belong to this workspace.
  const owns = async (table: "biz_customer" | "biz_item", rowId: number | null) =>
    rowId == null || (await db.execute(sql`SELECT 1 FROM ${sql.raw(table)} WHERE id = ${rowId} AND workspace_id = ${ws}`)).rows.length > 0;

  // Plan limits apply to adding new records only; editing, cancelling and reading are always allowed.
  const full = async (kind: "sales" | "bookings" | "items" | "customers", grace = 1) => {
    const cap = bizLimit(g.user.plans.kasora, kind);
    return cap != null && (await bizUsage(ws))[kind] >= Math.floor(cap * grace);
  };
  const upgrade = (what: string) => fail(`Your plan's limit for ${what} is used up. Upgrade on the Billing page.`, 402);

  if (HOSTED && g.user.plans.kasora === "trial" && b.action === "sale.create" && b.method === "debt") return fail("Pay later is part of the paid plans.", 402);

  switch (b.action) {
    case "receipt.save": {
      if (b.logo && HOSTED && g.user.plans.kasora === "trial") return fail("A logo on the receipt is part of the paid plans.", 402);
      const design = { header: b.header, footer: b.footer, width: b.width, showAddress: b.showAddress, showPhone: b.showPhone, showStaff: b.showStaff };
      await db.execute(sql`UPDATE biz_settings SET receipt = ${JSON.stringify(design)}::jsonb, receipt_logo = ${b.logo === undefined ? sql`receipt_logo` : sql`${b.logo}`} WHERE workspace_id = ${ws}`);
      return NextResponse.json({ ok: true });
    }
    case "branch.save": {
      if (HOSTED && g.user.plans.crewora === "trial") return fail("Branches are part of the paid plans.", 402);
      if (b.radius > 0 && (b.lat == null || b.lng == null)) return fail("Set the branch location before turning on the location check.");
      const r = b.id
        ? await db.execute(sql`UPDATE biz_branch SET name=${b.name}, address=${b.address}, lat=${b.lat}, lng=${b.lng}, radius_m=${b.radius} WHERE id=${b.id} AND workspace_id=${ws} RETURNING id`)
        : await db.execute(sql`INSERT INTO biz_branch (workspace_id, name, address, lat, lng, radius_m) SELECT ${ws}, ${b.name}, ${b.address}, ${b.lat}, ${b.lng}, ${b.radius} WHERE (SELECT count(*) FROM biz_branch WHERE workspace_id=${ws}) < 50 RETURNING id`);
      return r.rows.length ? NextResponse.json({ ok: true }) : fail(b.id ? "Not found" : "50 branches is the most a shop can have.", b.id ? 404 : 400);
    }
    case "branch.delete": {
      await db.execute(sql`DELETE FROM biz_branch WHERE id=${b.id} AND workspace_id=${ws}`);
      return NextResponse.json({ ok: true });
    }
    case "item.save": {
      if (!b.id && (await full("items"))) return upgrade("products and services");
      const stock = b.kind === "service" ? null : b.stock;
      const r = b.id
        ? await db.execute(sql`UPDATE biz_item SET name=${b.name}, sku=${b.sku}, kind=${b.kind}, price=${b.price}, cost=${b.cost}, stock=${b.stockWas !== undefined && b.stockWas === b.stock && b.kind === "product" ? sql`stock` : sql`${stock}`}, duration_min=${b.duration}, active=${b.active} WHERE id=${b.id} AND workspace_id=${ws} RETURNING id`)
        : await db.execute(sql`INSERT INTO biz_item (workspace_id, name, sku, kind, price, cost, stock, duration_min, active) VALUES (${ws}, ${b.name}, ${b.sku}, ${b.kind}, ${b.price}, ${b.cost}, ${stock}, ${b.duration}, ${b.active}) RETURNING id`);
      if (!r.rows.length) return fail("Not found", 404);
      const itemId = (r.rows[0] as { id: number }).id;
      if (b.photo === null) await db.execute(sql`DELETE FROM biz_item_photo WHERE item_id=${itemId}`);
      else if (b.photo) {
        const data = Buffer.from(b.photo.slice(b.photo.indexOf(",") + 1), "base64");
        await db.execute(sql`INSERT INTO biz_item_photo (item_id, data) VALUES (${itemId}, ${data}) ON CONFLICT (item_id) DO UPDATE SET data = excluded.data, updated_at = now()`);
      }
      return NextResponse.json({ ok: true });
    }
    case "item.import": {
      const cap = bizLimit(g.user.plans.kasora, "items");
      const out = await db.transaction(async (tx) => {
        // Same lock as sales, so stock cannot change halfway through.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(7421, ${ws})`);
        const have = (await tx.execute(sql`SELECT id, lower(name) AS name, sku, kind FROM biz_item WHERE workspace_id=${ws}`)).rows as { id: number; name: string; sku: string | null; kind: string }[];
        const bySku = new Map(have.filter((x) => x.sku).map((x) => [x.sku!, x.id]));
        const byName = new Map(have.map((x) => [x.name, x.id]));
        let added = 0, updated = 0, total = have.length;
        for (const [n, i] of b.items.entries()) {
          const found = (i.sku ? bySku.get(i.sku) : undefined) ?? byName.get(i.name.toLowerCase());
          if (found) {
            // Only columns present in the file change.
            const set = [sql`name=${i.name}`];
            if (i.sku !== undefined) set.push(sql`sku=${i.sku}`);
            if (i.kind !== undefined) set.push(sql`kind=${i.kind}`);
            if (i.price !== undefined) set.push(sql`price=${i.price}`);
            if (i.cost !== undefined) set.push(sql`cost=${i.cost}`);
            if (i.stock !== undefined) set.push(sql`stock=${i.stock}`);
            if (i.duration !== undefined) set.push(sql`duration_min=${i.duration}`);
            if (i.active !== undefined) set.push(sql`active=${i.active}`);
            await tx.execute(sql`UPDATE biz_item SET ${sql.join(set, sql`, `)} WHERE id=${found} AND workspace_id=${ws}`);
            updated++;
            continue;
          }
          if (i.price === undefined) throw new Rejected( `"${i.name}" (row ${n + 2}) is new and has no price. Nothing was imported.`);
          if (cap != null && ++total > cap) throw new Rejected(`Your plan holds ${cap} products and services, and this file would pass that. Nothing was imported.`);
          const kind = i.kind ?? "product";
          const [row] = (await tx.execute(sql`INSERT INTO biz_item (workspace_id, name, sku, kind, price, cost, stock, duration_min, active) VALUES (${ws}, ${i.name}, ${i.sku ?? null}, ${kind}, ${i.price}, ${i.cost ?? 0}, ${kind === "service" ? null : i.stock ?? null}, ${i.duration ?? null}, ${i.active ?? true}) RETURNING id`)).rows as { id: number }[];
          byName.set(i.name.toLowerCase(), row.id);
          if (i.sku) bySku.set(i.sku, row.id);
          added++;
        }
        return { added, updated };
      }).catch((e) => {
        if (!(e instanceof Rejected)) console.error("item import:", (e as Error).message);
        return { error: e instanceof Rejected ? e.message : "The import failed. Nothing was changed." };
      });
      if ("error" in out) return fail(out.error!, 409);
      await audit(g.user.id, "items.imported", `${out.added} added, ${out.updated} updated`);
      return NextResponse.json({ ok: true, ...out });
    }
    case "customer.save": {
      if (!b.id && (await full("customers"))) return upgrade("saved customers");
      const r = b.id
        ? await db.execute(sql`UPDATE biz_customer SET name=${b.name}, phone=${b.phone}, email=${b.email}, notes=${b.notes} WHERE id=${b.id} AND workspace_id=${ws} RETURNING id`)
        : await db.execute(sql`INSERT INTO biz_customer (workspace_id, name, phone, email, notes) VALUES (${ws}, ${b.name}, ${b.phone}, ${b.email}, ${b.notes}) RETURNING id`);
      return r.rows.length ? NextResponse.json({ ok: true, id: (r.rows[0] as { id: number }).id }) : fail("Not found", 404);
    }
    case "customer.delete": {
      const [d] = (await db.execute(sql`SELECT coalesce(sum(${OWED}),0)::float8 AS n FROM biz_sale x WHERE x.customer_id=${b.id} AND x.workspace_id=${ws}`)).rows as { n: number }[];
      if (d.n > 0) return fail("This customer still owes money. Record the payment first.", 409);
      await db.execute(sql`DELETE FROM biz_customer WHERE id=${b.id} AND workspace_id=${ws}`);
      await audit(g.user.id, "customer.deleted", String(b.id));
      return NextResponse.json({ ok: true });
    }
    case "sale.create": {
      if (!(await owns("biz_customer", b.customerId))) return fail("Customer not found", 404);
      const out = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(7421, ${ws})`);
        const dup = (await tx.execute(sql`SELECT id, number, total::float8 AS total, paid::float8 AS paid FROM biz_sale WHERE workspace_id=${ws} AND client_ref=${b.ref}`)).rows[0];
        if (dup) {
          // A retry of the same cart is answered with the saved sale; a changed cart under an old reference is not silently dropped.
          const [same] = (await tx.execute(sql`SELECT coalesce(string_agg(item_id || ':' || qty, ',' ORDER BY item_id, qty), '') AS k FROM biz_sale_line WHERE sale_id=${(dup as { id: number }).id}`)).rows as { k: string }[];
          const mine = [...b.lines].sort((x, y) => x.itemId - y.itemId || x.qty - y.qty).map((l) => `${l.itemId}:${l.qty}`).join(",");
          return same.k === mine ? { sale: dup } : { error: `This cart was already saved earlier as sale #${(dup as { number: number }).number}. Check Recent sales, then ring up only what is missing.`, saved: true };
        }
        const lines: { itemId: number; name: string; qty: number; price: number; cost: number; tracked: boolean }[] = [];
        for (const l of b.lines) {
          const it = (await tx.execute(sql`SELECT name, price::float8 AS price, cost::float8 AS cost, stock FROM biz_item WHERE id=${l.itemId} AND workspace_id=${ws} AND active FOR UPDATE`)).rows[0] as { name: string; price: number; cost: number; stock: number | null } | undefined;
          if (!it) return { error: "An item in the cart is no longer available." };
          const wanted = b.lines.filter((x) => x.itemId === l.itemId).reduce((a, x) => a + x.qty, 0);
          if (it.stock != null && it.stock < wanted) return { error: `Not enough stock for ${it.name}: ${it.stock} left.` };
          lines.push({ itemId: l.itemId, name: it.name, qty: l.qty, price: it.price, cost: it.cost, tracked: it.stock != null });
        }
        const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
        const cost = lines.reduce((a, l) => a + l.cost * l.qty, 0);
        if (b.discount > subtotal) return { error: "The discount is larger than the subtotal." };
        const { service, tax, total } = totals(subtotal, b.discount, s.service_pct, s.tax_pct, s.currency);
        if (b.expected != null && Math.abs(b.expected - total) > 0.01) return { error: "A price changed. The till is now updated; check the total and complete the sale again." };
        const paid = b.method === "cash" || b.method === "debt" ? b.paid : total;
        if (b.method === "debt") {
          if (b.customerId == null) return { error: "Choose a saved customer for a pay-later sale." };
          if (paid >= total) return { error: "The down payment covers the total. Choose a normal payment method." };
        } else if (paid < total) return { error: "The cash received is less than the total." };
        // Claimed before the sale is written, so two tills cannot charge one booking or one saved order.
        if (b.bookingId && !(await tx.execute(sql`SELECT 1 FROM biz_booking WHERE id=${b.bookingId} AND workspace_id=${ws} AND status='booked' FOR UPDATE`)).rows.length)
          return { error: "This booking was already charged or cancelled." };
        if (b.holdId && !(await tx.execute(sql`DELETE FROM biz_hold WHERE id=${b.holdId} AND workspace_id=${ws} RETURNING id`)).rows.length)
          return { error: "This saved order was already paid or removed at another till." };
        const sale = (await tx.execute(sql`INSERT INTO biz_sale (workspace_id, number, client_ref, customer_id, user_id, subtotal, discount, total, cost_total, method, paid, tax, service, staff, shift_id, branch_id)
          VALUES (${ws}, (SELECT coalesce(max(number),0)+1 FROM biz_sale WHERE workspace_id=${ws}), ${b.ref}, ${b.customerId}, ${g.user.id}, ${subtotal}, ${b.discount}, ${total}, ${cost}, ${b.method}, ${paid}, ${tax}, ${service}, ${b.staff},
            (SELECT id FROM biz_shift WHERE workspace_id=${ws} AND closed_at IS NULL),
            (SELECT branch_id FROM app_user WHERE id=${g.user.id}))
          RETURNING id, number, total::float8 AS total, paid::float8 AS paid`)).rows[0] as { id: number };
        for (const l of lines) {
          await tx.execute(sql`INSERT INTO biz_sale_line (sale_id, item_id, name, qty, price, cost, tracked) VALUES (${sale.id}, ${l.itemId}, ${l.name}, ${l.qty}, ${l.price}, ${l.cost}, ${l.tracked})`);
          if (l.tracked) await tx.execute(sql`UPDATE biz_item SET stock = stock - ${l.qty} WHERE id=${l.itemId}`);
        }
        if (b.bookingId) await tx.execute(sql`UPDATE biz_booking SET status='done' WHERE id=${b.bookingId} AND workspace_id=${ws} AND status='booked'`);
        return { sale };
      });
      return "error" in out ? NextResponse.json({ error: out.error, saved: "saved" in out }, { status: 409 }) : NextResponse.json({ ok: true, sale: out.sale });
    }
    case "sale.void": {
      const voided = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(7421, ${ws})`);
        const r = await tx.execute(sql`UPDATE biz_sale SET voided_at=now() WHERE id=${b.id} AND workspace_id=${ws} AND voided_at IS NULL RETURNING id`);
        if (!r.rows.length) return false;
        // Money handed back now comes out of the open drawer, even if it was taken in an earlier shift.
        await tx.execute(sql`INSERT INTO biz_cash (shift_id, amount, label)
          SELECT s.id, -t.n, 'Refund for cancelled sale #' || t.number FROM biz_shift s, (SELECT x.number,
              (CASE WHEN x.shift_id IS DISTINCT FROM o.id THEN CASE x.method WHEN 'cash' THEN x.total WHEN 'debt' THEN x.paid ELSE 0 END ELSE 0 END)
              + coalesce((SELECT sum(amount) FROM biz_payment p WHERE p.sale_id = x.id AND p.method = 'cash' AND p.shift_id IS DISTINCT FROM o.id), 0) AS n
            FROM biz_sale x, (SELECT id FROM biz_shift WHERE workspace_id=${ws} AND closed_at IS NULL) o WHERE x.id=${b.id}) t
          WHERE s.workspace_id=${ws} AND s.closed_at IS NULL AND t.n > 0`);
        await tx.execute(sql`UPDATE biz_item i SET stock = i.stock + l.qty FROM (SELECT item_id, sum(qty) AS qty FROM biz_sale_line WHERE sale_id=${b.id} AND tracked GROUP BY item_id) l WHERE i.id = l.item_id AND i.stock IS NOT NULL`);
        return true;
      });
      if (!voided) return fail("That sale is already cancelled.", 409);
      await audit(g.user.id, "sale.voided", String(b.id));
      return NextResponse.json({ ok: true });
    }
    case "payment.add": {
      const out = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(7421, ${ws})`);
        if ((await tx.execute(sql`SELECT 1 FROM biz_payment p JOIN biz_sale x ON x.id=p.sale_id WHERE p.sale_id=${b.saleId} AND p.ref=${b.ref} AND x.workspace_id=${ws}`)).rows.length) return null;
        const [r] = (await tx.execute(sql`SELECT ${OWED} AS owed FROM biz_sale x WHERE x.id = ${b.saleId} AND x.workspace_id = ${ws}`)).rows as { owed: number }[];
        if (!r) return "Not found";
        if (b.amount > r.owed + 0.001) return r.owed > 0 ? "That is more than what is still owed." : "Nothing is owed on this sale.";
        await tx.execute(sql`INSERT INTO biz_payment (sale_id, ref, amount, method, user_id, shift_id) VALUES (${b.saleId}, ${b.ref}, ${b.amount}, ${b.method}, ${g.user.id},
          (SELECT id FROM biz_shift WHERE workspace_id=${ws} AND closed_at IS NULL))`);
        return null;
      });
      return out ? fail(out, 409) : NextResponse.json({ ok: true });
    }
    case "shift.open": {
      const r = await db.execute(sql`INSERT INTO biz_shift (workspace_id, user_id, open_cash) VALUES (${ws}, ${g.user.id}, ${b.cash}) ON CONFLICT DO NOTHING RETURNING id`);
      return r.rows.length ? NextResponse.json({ ok: true }) : fail("A shift is already open.", 409);
    }
    case "shift.close": {
      const out = await db.transaction(async (tx) => {
        // Same lock as sales, so no sale can slip in between counting and closing.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(7421, ${ws})`);
        const [open] = (await tx.execute(sql`SELECT id FROM biz_shift WHERE workspace_id=${ws} AND closed_at IS NULL`)).rows as { id: number }[];
        if (!open) return null;
        const expected = await drawerCash(tx, open.id);
        await tx.execute(sql`UPDATE biz_shift SET closed_at=now(), counted_cash=${b.counted}, expected_cash=${expected}, note=${b.note} WHERE id=${open.id}`);
        return { expected };
      });
      if (!out) return fail("No shift is open.", 409);
      await audit(g.user.id, "shift.closed", `${b.counted - out.expected}`);
      return NextResponse.json({ ok: true, expected: out.expected });
    }
    case "cash.move": {
      const ok = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(7421, ${ws})`);
        const [open] = (await tx.execute(sql`SELECT id FROM biz_shift WHERE workspace_id=${ws} AND closed_at IS NULL`)).rows as { id: number }[];
        if (!open) return false;
        await tx.execute(sql`INSERT INTO biz_cash (shift_id, ref, amount, label) VALUES (${open.id}, ${b.ref}, ${b.amount}, ${b.label}) ON CONFLICT (shift_id, ref) DO NOTHING`);
        return true;
      });
      return ok ? NextResponse.json({ ok: true }) : fail("Open a shift first.", 409);
    }
    case "hold.save": {
      if (!(await owns("biz_customer", b.customerId))) return fail("Customer not found", 404);
      // Saving a resumed order again replaces it.
      const r = b.id
        ? await db.execute(sql`UPDATE biz_hold SET name=${b.name}, customer_id=${b.customerId}, lines=${JSON.stringify(b.lines)}::jsonb, discount=${b.discount}, staff=${b.staff}, booking_id=${b.bookingId} WHERE id=${b.id} AND workspace_id=${ws} RETURNING id`)
        : await db.execute(sql`INSERT INTO biz_hold (workspace_id, name, customer_id, lines, discount, staff, booking_id) SELECT ${ws}, ${b.name}, ${b.customerId}, ${JSON.stringify(b.lines)}::jsonb, ${b.discount}, ${b.staff}, ${b.bookingId}
            WHERE (SELECT count(*) FROM biz_hold WHERE workspace_id=${ws}) < 100 RETURNING id`);
      return r.rows.length ? NextResponse.json({ ok: true }) : fail(b.id ? "This saved order was already paid or removed." : "Too many saved orders. Finish or remove some first.", 409);
    }
    case "hold.delete":
      await db.execute(sql`DELETE FROM biz_hold WHERE id=${b.id} AND workspace_id=${ws}`);
      return NextResponse.json({ ok: true });
    case "booking.create": {
      if (!(await owns("biz_customer", b.customerId)) || !(await owns("biz_item", b.itemId))) return fail("Not found", 404);
      if (await full("bookings")) return upgrade("bookings this month");
      const starts = sql`(${b.starts}::timestamp AT TIME ZONE ${s.timezone})`;
      const saved = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(7422, ${ws})`);
        if (!b.force) {
          if (await slotTaken(tx, ws, starts, b.duration, b.staff, s.capacity)) return false;
        }
        await tx.execute(sql`INSERT INTO biz_booking (workspace_id, customer_id, item_id, staff, starts_at, duration_min, note) VALUES (${ws}, ${b.customerId}, ${b.itemId}, ${b.staff}, ${starts}, ${b.duration}, ${b.note})`);
        return true;
      });
      if (!saved) return NextResponse.json({ error: "That time overlaps another booking.", clash: true }, { status: 409 });
      return NextResponse.json({ ok: true });
    }
    case "booking.status":
      await db.execute(sql`UPDATE biz_booking SET status=${b.status} WHERE id=${b.id} AND workspace_id=${ws}`);
      return NextResponse.json({ ok: true });
    case "expense.add":
      await db.execute(sql`INSERT INTO biz_expense (workspace_id, label, amount, spent_on) VALUES (${ws}, ${b.label}, ${b.amount}, ${b.date}::date)`);
      return NextResponse.json({ ok: true });
    case "expense.delete":
      await db.execute(sql`DELETE FROM biz_expense WHERE id=${b.id} AND workspace_id=${ws}`);
      return NextResponse.json({ ok: true });
    case "settings.save":
      if (b.googleUrl && !isGoogleReviewUrl(b.googleUrl)) return fail("Paste the review link from your Google Business Profile. It starts with https:// and is a Google address.");
      if (b.closeTime <= b.openTime) return fail("Closing time must be after opening time.");
      await db.execute(sql`UPDATE biz_settings SET business_name=${b.businessName}, currency=${b.currency}, timezone=${b.timezone}, phone=${b.phone}, address=${b.address}, google_review_url=${b.googleUrl || null}, booking_open=${b.bookingOpen}, capacity=${b.capacity}, tax_pct=${b.taxPct}, service_pct=${b.servicePct}, open_time=${b.openTime}, close_time=${b.closeTime} WHERE workspace_id=${ws}`);
      return NextResponse.json({ ok: true });
  }
}
