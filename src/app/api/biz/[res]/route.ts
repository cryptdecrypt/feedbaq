import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { audit, guard } from "@/lib/auth";
import { csvResponse } from "@/lib/csv";
import { bizLimit, bizUsage } from "@/lib/plans";
import { BOOKING_STATUS, METHODS, ensureBiz, settingsFor, slotTaken } from "@/lib/biz";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ res: string }> };

const text = (max: number) => z.string().trim().max(max);
const opt = (max: number) => text(max).optional().transform((v) => v || null);
const money = z.number().min(0).max(999_999_999_999);
const id = z.coerce.number().int().positive();
const local = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("item.save"), id: id.optional(), name: text(80).min(1), kind: z.enum(["product", "service"]), price: money, cost: money.default(0), stock: z.number().int().min(0).max(1_000_000).nullable().default(null), duration: z.number().int().min(5).max(1440).nullable().default(null), stockWas: z.number().int().nullable().optional(), active: z.boolean().default(true) }),
  z.object({ action: z.literal("customer.save"), id: id.optional(), name: text(80).min(1), phone: opt(30), email: opt(120), notes: opt(1000) }),
  z.object({ action: z.literal("customer.delete"), id }),
  z.object({ action: z.literal("sale.create"), ref: text(64).min(8), customerId: id.nullable().default(null), discount: money.default(0), method: z.enum(METHODS), paid: money, expected: money.optional(), lines: z.array(z.object({ itemId: id, qty: z.number().int().min(1).max(10_000) })).min(1).max(100) }),
  z.object({ action: z.literal("sale.void"), id }),
  z.object({ action: z.literal("booking.create"), customerId: id.nullable().default(null), itemId: id.nullable().default(null), staff: opt(60), starts: local, duration: z.number().int().min(5).max(1440), note: opt(500), force: z.boolean().default(false) }),
  z.object({ action: z.literal("booking.status"), id, status: z.enum(BOOKING_STATUS) }),
  z.object({ action: z.literal("expense.add"), label: text(80).min(1), amount: money, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  z.object({ action: z.literal("expense.delete"), id }),
  z.object({ action: z.literal("settings.save"), businessName: text(80).min(1), currency: z.enum(["IDR", "USD", "MYR", "SGD", "EUR"]), timezone: z.enum(["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura", "Asia/Kuala_Lumpur", "Asia/Singapore", "UTC"]), phone: opt(30), address: opt(200), bookingOpen: z.boolean(), capacity: z.number().int().min(1).max(50), openTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), closeTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }),
]);
const ADMIN = new Set(["item.save", "customer.delete", "sale.void", "expense.add", "expense.delete", "settings.save"]);
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(req: Request, ctx: Ctx) {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  const ws = g.user.workspaceId;
  const s = await settingsFor(ws);
  const q = new URL(req.url).searchParams;
  const rows = async (query: ReturnType<typeof sql>) => (await db.execute(query)).rows;
  const base = { settings: s, role: g.user.role };
  switch ((await ctx.params).res) {
    case "items":
      return NextResponse.json({ ...base, salesCap: bizLimit(g.user.plan, "sales"), salesUsed: (await bizUsage(ws)).sales, items: await rows(sql`SELECT id, name, kind, price::float8 AS price, cost::float8 AS cost, stock, duration_min, active FROM biz_item WHERE workspace_id = ${ws} ORDER BY active DESC, name LIMIT 5000`) });
    case "customers": {
      const like = `%${(q.get("q") ?? "").slice(0, 60).replace(/[%_\\]/g, "\\$&")}%`;
      return NextResponse.json({ ...base, customers: await rows(sql`SELECT c.id, c.name, c.phone, c.email, c.notes,
          (SELECT coalesce(sum(total),0)::float8 FROM biz_sale x WHERE x.customer_id = c.id AND x.voided_at IS NULL) AS spent,
          (SELECT count(*)::int FROM biz_sale x WHERE x.customer_id = c.id AND x.voided_at IS NULL) AS visits,
          (SELECT max(starts_at) FROM biz_booking b WHERE b.customer_id = c.id) AS last_booking
        FROM biz_customer c WHERE c.workspace_id = ${ws} AND (c.name ILIKE ${like} OR coalesce(c.phone,'') ILIKE ${like}) ORDER BY c.name LIMIT 500`) });
    }
    case "sales":
      return NextResponse.json({ ...base, sales: await rows(sql`SELECT x.id, x.number, x.total::float8 AS total, x.method, x.voided_at, x.created_at, c.name AS customer
        FROM biz_sale x LEFT JOIN biz_customer c ON c.id = x.customer_id WHERE x.workspace_id = ${ws} ORDER BY x.id DESC LIMIT 20`) });
    case "bookings": {
      const day = /^\d{4}-\d{2}-\d{2}$/.test(q.get("day") ?? "") ? q.get("day")! : null;
      return NextResponse.json({ ...base, bookings: await rows(sql`SELECT b.id, b.starts_at, b.duration_min, b.status, b.staff, b.note, b.source, c.name AS customer, c.phone, i.name AS service
        FROM biz_booking b LEFT JOIN biz_customer c ON c.id = b.customer_id LEFT JOIN biz_item i ON i.id = b.item_id
        WHERE b.workspace_id = ${ws} AND ${day ? sql`(b.starts_at AT TIME ZONE ${s.timezone})::date = ${day}::date` : sql`b.starts_at >= now() - interval '2 hours' AND b.status = 'booked'`}
        ORDER BY b.starts_at LIMIT 200`) });
    }
    case "report": {
      const days = Math.min(Math.max(Number(q.get("days")) || 30, 1), 366);
      const from = sql`((now() AT TIME ZONE ${s.timezone})::date - ${days - 1}::int)`;
      const sold = sql`x.workspace_id = ${ws} AND x.voided_at IS NULL AND (x.created_at AT TIME ZONE ${s.timezone})::date >= ${from}`;
      const [sum] = await rows(sql`SELECT count(*)::int AS sales, coalesce(sum(total),0)::float8 AS revenue, coalesce(sum(cost_total),0)::float8 AS cost FROM biz_sale x WHERE ${sold}`);
      const [exp] = await rows(sql`SELECT coalesce(sum(amount),0)::float8 AS expenses FROM biz_expense WHERE workspace_id = ${ws} AND spent_on >= ${from}`);
      return NextResponse.json({
        ...base, ...sum, ...exp,
        byMethod: await rows(sql`SELECT method, count(*)::int AS n, sum(total)::float8 AS amount FROM biz_sale x WHERE ${sold} GROUP BY method ORDER BY amount DESC`),
        daily: await rows(sql`SELECT to_char((x.created_at AT TIME ZONE ${s.timezone})::date, 'YYYY-MM-DD') AS day, sum(total)::float8 AS revenue FROM biz_sale x WHERE ${sold} GROUP BY 1 ORDER BY 1`),
        top: await rows(sql`SELECT l.name, sum(l.qty)::int AS qty, sum(l.qty * l.price)::float8 AS amount FROM biz_sale_line l JOIN biz_sale x ON x.id = l.sale_id WHERE ${sold} GROUP BY l.name ORDER BY amount DESC LIMIT 5`),
        low: await rows(sql`SELECT name, stock FROM biz_item WHERE workspace_id = ${ws} AND active AND stock IS NOT NULL AND stock <= 5 ORDER BY stock LIMIT 10`),
        expenseList: await rows(sql`SELECT id, label, amount::float8 AS amount, to_char(spent_on, 'YYYY-MM-DD') AS date FROM biz_expense WHERE workspace_id = ${ws} AND spent_on >= ${from} ORDER BY spent_on DESC, id DESC LIMIT 50`),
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
        ...base, ...sum,
        bookings: await rows(sql`SELECT b.id, b.starts_at, b.staff, c.name AS customer, i.name AS service FROM biz_booking b
          LEFT JOIN biz_customer c ON c.id=b.customer_id LEFT JOIN biz_item i ON i.id=b.item_id
          WHERE b.workspace_id=${ws} AND b.status='booked' AND (b.starts_at AT TIME ZONE ${s.timezone})::date = ${today} ORDER BY b.starts_at LIMIT 20`),
        low: await rows(sql`SELECT name, stock FROM biz_item WHERE workspace_id=${ws} AND active AND stock IS NOT NULL AND stock <= 5 ORDER BY stock LIMIT 5`),
      });
    }
    case "history": {
      const cid = Number(q.get("id")) || 0;
      return NextResponse.json({ ...base,
        sales: await rows(sql`SELECT x.id, x.number, x.total::float8 AS total, x.created_at, x.voided_at,
          (SELECT string_agg(qty || ' x ' || name, ', ') FROM biz_sale_line l WHERE l.sale_id = x.id) AS items
          FROM biz_sale x WHERE x.workspace_id=${ws} AND x.customer_id=${cid} ORDER BY x.id DESC LIMIT 20`),
        bookings: await rows(sql`SELECT b.id, b.starts_at, b.status, i.name AS service FROM biz_booking b LEFT JOIN biz_item i ON i.id=b.item_id
          WHERE b.workspace_id=${ws} AND b.customer_id=${cid} ORDER BY b.starts_at DESC LIMIT 20`) });
    }
    case "export": {
      if (g.user.role !== "admin") return fail("Only an admin can export.", 403);
      await audit(g.user.id, "business.exported", q.get("kind") ?? "");
      if (q.get("kind") === "customers") {
        const list = await rows(sql`SELECT name, phone, email, notes, to_char(created_at AT TIME ZONE ${s.timezone}, 'YYYY-MM-DD') AS added FROM biz_customer WHERE workspace_id=${ws} ORDER BY name`);
        return csvResponse("customers.csv", ["name", "phone", "email", "notes", "added"], list.map((x) => [x.name, x.phone, x.email, x.notes, x.added]));
      }
      const list = await rows(sql`SELECT x.number, to_char(x.created_at AT TIME ZONE ${s.timezone}, 'YYYY-MM-DD HH24:MI') AS at, c.name AS customer, x.method,
        (SELECT string_agg(qty || ' x ' || name, '; ') FROM biz_sale_line l WHERE l.sale_id=x.id) AS items, x.subtotal, x.discount, x.total,
        CASE WHEN x.voided_at IS NULL THEN '' ELSE 'cancelled' END AS status
        FROM biz_sale x LEFT JOIN biz_customer c ON c.id=x.customer_id WHERE x.workspace_id=${ws} ORDER BY x.number`);
      return csvResponse("sales.csv", ["number", "date", "customer", "payment", "items", "subtotal", "discount", "total", "status"], list.map((x) => [x.number, x.at, x.customer, x.method, x.items, x.subtotal, x.discount, x.total, x.status]));
    }
    default:
      return fail("Not found", 404);
  }
}

export async function POST(req: Request) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Please check the form: some fields are missing or invalid.");
  const b = p.data;
  if (ADMIN.has(b.action) && g.user.role !== "admin") return fail("Only an admin can do that.", 403);
  const ws = g.user.workspaceId;
  await ensureBiz();
  const s = await settingsFor(ws);
  // Ids sent by the client must belong to this workspace.
  const owns = async (table: "biz_customer" | "biz_item", rowId: number | null) =>
    rowId == null || (await db.execute(sql`SELECT 1 FROM ${sql.raw(table)} WHERE id = ${rowId} AND workspace_id = ${ws}`)).rows.length > 0;

  // Plan limits apply to adding new records only; editing, cancelling and reading are always allowed.
  const full = async (kind: "sales" | "bookings" | "items" | "customers", grace = 1) => {
    const cap = bizLimit(g.user.plan, kind);
    return cap != null && (await bizUsage(ws))[kind] >= Math.floor(cap * grace);
  };
  const upgrade = (what: string) => fail(`Your plan's limit for ${what} is used up. Upgrade on the Billing page.`, 402);

  switch (b.action) {
    case "item.save": {
      if (!b.id && (await full("items"))) return upgrade("products and services");
      const stock = b.kind === "service" ? null : b.stock;
      const r = b.id
        ? await db.execute(sql`UPDATE biz_item SET name=${b.name}, kind=${b.kind}, price=${b.price}, cost=${b.cost}, stock=${b.stockWas !== undefined && b.stockWas === b.stock && b.kind === "product" ? sql`stock` : sql`${stock}`}, duration_min=${b.duration}, active=${b.active} WHERE id=${b.id} AND workspace_id=${ws} RETURNING id`)
        : await db.execute(sql`INSERT INTO biz_item (workspace_id, name, kind, price, cost, stock, duration_min, active) VALUES (${ws}, ${b.name}, ${b.kind}, ${b.price}, ${b.cost}, ${stock}, ${b.duration}, ${b.active}) RETURNING id`);
      return r.rows.length ? NextResponse.json({ ok: true }) : fail("Not found", 404);
    }
    case "customer.save": {
      if (!b.id && (await full("customers"))) return upgrade("saved customers");
      const r = b.id
        ? await db.execute(sql`UPDATE biz_customer SET name=${b.name}, phone=${b.phone}, email=${b.email}, notes=${b.notes} WHERE id=${b.id} AND workspace_id=${ws} RETURNING id`)
        : await db.execute(sql`INSERT INTO biz_customer (workspace_id, name, phone, email, notes) VALUES (${ws}, ${b.name}, ${b.phone}, ${b.email}, ${b.notes}) RETURNING id`);
      return r.rows.length ? NextResponse.json({ ok: true, id: (r.rows[0] as { id: number }).id }) : fail("Not found", 404);
    }
    case "customer.delete":
      await db.execute(sql`DELETE FROM biz_customer WHERE id=${b.id} AND workspace_id=${ws}`);
      await audit(g.user.id, "customer.deleted", String(b.id));
      return NextResponse.json({ ok: true });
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
        const total = Math.round((subtotal - b.discount) * 100) / 100;
        if (b.expected != null && Math.abs(b.expected - total) > 0.01) return { error: "A price changed. The till is now updated; check the total and complete the sale again." };
        const paid = b.method === "cash" ? b.paid : total;
        if (paid < total) return { error: "The cash received is less than the total." };
        const sale = (await tx.execute(sql`INSERT INTO biz_sale (workspace_id, number, client_ref, customer_id, user_id, subtotal, discount, total, cost_total, method, paid)
          VALUES (${ws}, (SELECT coalesce(max(number),0)+1 FROM biz_sale WHERE workspace_id=${ws}), ${b.ref}, ${b.customerId}, ${g.user.id}, ${subtotal}, ${b.discount}, ${total}, ${cost}, ${b.method}, ${paid})
          RETURNING id, number, total::float8 AS total, paid::float8 AS paid`)).rows[0] as { id: number };
        for (const l of lines) {
          await tx.execute(sql`INSERT INTO biz_sale_line (sale_id, item_id, name, qty, price, cost, tracked) VALUES (${sale.id}, ${l.itemId}, ${l.name}, ${l.qty}, ${l.price}, ${l.cost}, ${l.tracked})`);
          if (l.tracked) await tx.execute(sql`UPDATE biz_item SET stock = stock - ${l.qty} WHERE id=${l.itemId}`);
        }
        return { sale };
      });
      return "error" in out ? NextResponse.json({ error: out.error, saved: "saved" in out }, { status: 409 }) : NextResponse.json({ ok: true, sale: out.sale });
    }
    case "sale.void": {
      const voided = await db.transaction(async (tx) => {
        const r = await tx.execute(sql`UPDATE biz_sale SET voided_at=now() WHERE id=${b.id} AND workspace_id=${ws} AND voided_at IS NULL RETURNING id`);
        if (!r.rows.length) return false;
        await tx.execute(sql`UPDATE biz_item i SET stock = i.stock + l.qty FROM (SELECT item_id, sum(qty) AS qty FROM biz_sale_line WHERE sale_id=${b.id} AND tracked GROUP BY item_id) l WHERE i.id = l.item_id AND i.stock IS NOT NULL`);
        return true;
      });
      if (!voided) return fail("That sale is already cancelled.", 409);
      await audit(g.user.id, "sale.voided", String(b.id));
      return NextResponse.json({ ok: true });
    }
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
      if (b.closeTime <= b.openTime) return fail("Closing time must be after opening time.");
      await db.execute(sql`UPDATE biz_settings SET business_name=${b.businessName}, currency=${b.currency}, timezone=${b.timezone}, phone=${b.phone}, address=${b.address}, booking_open=${b.bookingOpen}, capacity=${b.capacity}, open_time=${b.openTime}, close_time=${b.closeTime} WHERE workspace_id=${ws}`);
      return NextResponse.json({ ok: true });
  }
}
