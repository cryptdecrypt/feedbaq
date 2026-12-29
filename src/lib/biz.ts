import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { plansSql } from "@/lib/plans";
import { plansOf, type Plans } from "@/lib/products";
import { db, ensureSchema } from "@/db";

export const METHODS = ["cash", "qris", "transfer", "card"] as const;
/** "debt" (kasbon): the goods leave now, the rest is paid later. Needs a saved customer. */
export const SALE_METHODS = [...METHODS, "debt"] as const;
export const BOOKING_STATUS = ["booked", "done", "cancelled", "no_show"] as const;

let ready: Promise<unknown> | null = null;
/** Tables of the business modules. Every table hangs off workspace with ON DELETE CASCADE. */
export function ensureBiz() {
  ready ??= ensureSchema().then(() => db.execute(sql.raw(`
    CREATE TABLE IF NOT EXISTS biz_settings (
      workspace_id INTEGER PRIMARY KEY REFERENCES workspace(id) ON DELETE CASCADE, public_id TEXT NOT NULL UNIQUE,
      business_name TEXT NOT NULL, currency TEXT NOT NULL DEFAULT 'USD', timezone TEXT NOT NULL DEFAULT 'UTC',
      phone TEXT, address TEXT, booking_open BOOLEAN NOT NULL DEFAULT false);
    CREATE TABLE IF NOT EXISTS biz_customer (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      name TEXT NOT NULL, phone TEXT, email TEXT, notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS biz_item (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'product', price NUMERIC(14,2) NOT NULL, cost NUMERIC(14,2) NOT NULL DEFAULT 0,
      stock INTEGER, duration_min INTEGER, active BOOLEAN NOT NULL DEFAULT true);
    CREATE TABLE IF NOT EXISTS biz_sale (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE, number INTEGER NOT NULL,
      client_ref TEXT NOT NULL, customer_id INTEGER REFERENCES biz_customer(id) ON DELETE SET NULL,
      user_id INTEGER REFERENCES app_user(id) ON DELETE SET NULL, subtotal NUMERIC(14,2) NOT NULL, discount NUMERIC(14,2) NOT NULL DEFAULT 0,
      total NUMERIC(14,2) NOT NULL, cost_total NUMERIC(14,2) NOT NULL DEFAULT 0, method TEXT NOT NULL, paid NUMERIC(14,2) NOT NULL,
      voided_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (workspace_id, client_ref), UNIQUE (workspace_id, number));
    CREATE TABLE IF NOT EXISTS biz_sale_line (
      id SERIAL PRIMARY KEY, sale_id INTEGER NOT NULL REFERENCES biz_sale(id) ON DELETE CASCADE,
      item_id INTEGER REFERENCES biz_item(id) ON DELETE SET NULL, name TEXT NOT NULL, qty INTEGER NOT NULL,
      price NUMERIC(14,2) NOT NULL, cost NUMERIC(14,2) NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS biz_booking (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      customer_id INTEGER REFERENCES biz_customer(id) ON DELETE SET NULL, item_id INTEGER REFERENCES biz_item(id) ON DELETE SET NULL,
      staff TEXT, starts_at TIMESTAMPTZ NOT NULL, duration_min INTEGER NOT NULL DEFAULT 60, status TEXT NOT NULL DEFAULT 'booked',
      note TEXT, source TEXT NOT NULL DEFAULT 'app', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS biz_expense (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      label TEXT NOT NULL, amount NUMERIC(14,2) NOT NULL, spent_on DATE NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS capacity INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS open_time TEXT NOT NULL DEFAULT '09:00';
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS close_time TEXT NOT NULL DEFAULT '21:00';
    ALTER TABLE biz_customer ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'app';
    ALTER TABLE biz_sale_line ADD COLUMN IF NOT EXISTS tracked BOOLEAN NOT NULL DEFAULT true;
    ALTER TABLE biz_settings ALTER COLUMN currency SET DEFAULT 'USD';
    ALTER TABLE biz_settings ALTER COLUMN timezone SET DEFAULT 'UTC';
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS tax_pct NUMERIC(5,2) NOT NULL DEFAULT 0;
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS service_pct NUMERIC(5,2) NOT NULL DEFAULT 0;
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS google_review_url TEXT;
    ALTER TABLE biz_item ADD COLUMN IF NOT EXISTS sku TEXT;
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS work_start TEXT NOT NULL DEFAULT '09:00';
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS late_grace INTEGER NOT NULL DEFAULT 10;
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS leave_quota INTEGER NOT NULL DEFAULT 12;
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS shop_lat DOUBLE PRECISION;
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS shop_lng DOUBLE PRECISION;
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS radius_m INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS receipt JSONB;
    ALTER TABLE biz_settings ADD COLUMN IF NOT EXISTS receipt_logo TEXT;
    CREATE TABLE IF NOT EXISTS biz_attendance (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE, day DATE NOT NULL,
      clock_in TIMESTAMPTZ NOT NULL, clock_out TIMESTAMPTZ, late_min INTEGER NOT NULL DEFAULT 0, UNIQUE (user_id, day));
    CREATE TABLE IF NOT EXISTS biz_leave (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE, kind TEXT NOT NULL,
      start_date DATE NOT NULL, end_date DATE NOT NULL, reason TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending',
      decided_by INTEGER REFERENCES app_user(id) ON DELETE SET NULL, decided_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS biz_branch (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      name TEXT NOT NULL, address TEXT, lat DOUBLE PRECISION, lng DOUBLE PRECISION, radius_m INTEGER NOT NULL DEFAULT 0);
    ALTER TABLE app_user ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES biz_branch(id) ON DELETE SET NULL;
    ALTER TABLE app_user ADD COLUMN IF NOT EXISTS pay_base NUMERIC(14,2) NOT NULL DEFAULT 0;
    ALTER TABLE app_user ADD COLUMN IF NOT EXISTS pay_allowance NUMERIC(14,2) NOT NULL DEFAULT 0;
    ALTER TABLE app_user ADD COLUMN IF NOT EXISTS pay_overtime NUMERIC(14,2) NOT NULL DEFAULT 0;
    ALTER TABLE app_user ADD COLUMN IF NOT EXISTS pay_late NUMERIC(14,2) NOT NULL DEFAULT 0;
    ALTER TABLE biz_sale ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES biz_branch(id) ON DELETE SET NULL;
    CREATE TABLE IF NOT EXISTS biz_work_shift (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      name TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS biz_roster (
      workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE, day DATE NOT NULL,
      shift_id INTEGER NOT NULL REFERENCES biz_work_shift(id) ON DELETE CASCADE, PRIMARY KEY (user_id, day));
    -- Pay records outlive the account they belonged to.
    CREATE TABLE IF NOT EXISTS biz_payslip (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES app_user(id) ON DELETE SET NULL, name TEXT NOT NULL, month TEXT NOT NULL, detail JSONB NOT NULL,
      total NUMERIC(14,2) NOT NULL, loan NUMERIC(14,2) NOT NULL DEFAULT 0, expense_id INTEGER, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (user_id, month));
    CREATE TABLE IF NOT EXISTS biz_request (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE, type TEXT NOT NULL, day DATE NOT NULL,
      hours NUMERIC(5,2), amount NUMERIC(14,2), installment NUMERIC(14,2), other_user_id INTEGER REFERENCES app_user(id) ON DELETE CASCADE,
      note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', paid_slip INTEGER REFERENCES biz_payslip(id) ON DELETE SET NULL,
      decided_by INTEGER REFERENCES app_user(id) ON DELETE SET NULL, decided_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS biz_item_photo (
      item_id INTEGER PRIMARY KEY REFERENCES biz_item(id) ON DELETE CASCADE, data BYTEA NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS biz_shift (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES app_user(id) ON DELETE SET NULL, opened_at TIMESTAMPTZ NOT NULL DEFAULT now(), closed_at TIMESTAMPTZ,
      open_cash NUMERIC(14,2) NOT NULL, counted_cash NUMERIC(14,2), expected_cash NUMERIC(14,2), note TEXT);
    CREATE UNIQUE INDEX IF NOT EXISTS biz_shift_open_idx ON biz_shift(workspace_id) WHERE closed_at IS NULL;
    CREATE TABLE IF NOT EXISTS biz_cash (
      id SERIAL PRIMARY KEY, shift_id INTEGER NOT NULL REFERENCES biz_shift(id) ON DELETE CASCADE,
      amount NUMERIC(14,2) NOT NULL, label TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    ALTER TABLE biz_sale ADD COLUMN IF NOT EXISTS tax NUMERIC(14,2) NOT NULL DEFAULT 0;
    ALTER TABLE biz_sale ADD COLUMN IF NOT EXISTS service NUMERIC(14,2) NOT NULL DEFAULT 0;
    ALTER TABLE biz_sale ADD COLUMN IF NOT EXISTS staff TEXT;
    ALTER TABLE biz_sale ADD COLUMN IF NOT EXISTS shift_id INTEGER REFERENCES biz_shift(id) ON DELETE SET NULL;
    CREATE TABLE IF NOT EXISTS biz_payment (
      id SERIAL PRIMARY KEY, sale_id INTEGER NOT NULL REFERENCES biz_sale(id) ON DELETE CASCADE,
      amount NUMERIC(14,2) NOT NULL, method TEXT NOT NULL, user_id INTEGER REFERENCES app_user(id) ON DELETE SET NULL,
      shift_id INTEGER REFERENCES biz_shift(id) ON DELETE SET NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE INDEX IF NOT EXISTS biz_payment_sale_idx ON biz_payment(sale_id);
    CREATE TABLE IF NOT EXISTS biz_hold (
      id SERIAL PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
      name TEXT NOT NULL, customer_id INTEGER REFERENCES biz_customer(id) ON DELETE SET NULL, lines JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    ALTER TABLE biz_hold ADD COLUMN IF NOT EXISTS discount NUMERIC(14,2) NOT NULL DEFAULT 0;
    ALTER TABLE biz_hold ADD COLUMN IF NOT EXISTS staff TEXT;
    ALTER TABLE biz_hold ADD COLUMN IF NOT EXISTS booking_id INTEGER;
    ALTER TABLE biz_payment ADD COLUMN IF NOT EXISTS ref TEXT;
    ALTER TABLE biz_cash ADD COLUMN IF NOT EXISTS ref TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS biz_payment_ref_idx ON biz_payment(sale_id, ref);
    CREATE UNIQUE INDEX IF NOT EXISTS biz_cash_ref_idx ON biz_cash(shift_id, ref);
    CREATE INDEX IF NOT EXISTS biz_sale_shift_idx ON biz_sale(shift_id);
    CREATE INDEX IF NOT EXISTS biz_sale_customer_idx ON biz_sale(customer_id);
    CREATE INDEX IF NOT EXISTS biz_booking_customer_idx ON biz_booking(customer_id);
    CREATE INDEX IF NOT EXISTS biz_sale_line_sale_idx ON biz_sale_line(sale_id);
    CREATE INDEX IF NOT EXISTS biz_sale_ws_idx ON biz_sale(workspace_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS biz_booking_ws_idx ON biz_booking(workspace_id, starts_at);
    CREATE INDEX IF NOT EXISTS biz_customer_ws_idx ON biz_customer(workspace_id, name);
    CREATE INDEX IF NOT EXISTS biz_item_ws_idx ON biz_item(workspace_id, name);
  `))).catch((e) => { ready = null; throw e; });
  return ready;
}

export const OWED = sql`(CASE WHEN x.method = 'debt' AND x.voided_at IS NULL THEN x.total - x.paid - coalesce((SELECT sum(amount) FROM biz_payment p WHERE p.sale_id = x.id), 0) ELSE 0 END)::float8`;
type Exec = Pick<typeof db, "execute">;
/**
 * True when the new time cannot be taken: the named staff member is busy, or as many bookings as the business can serve at once already overlap.
 * shortcut: counts every overlapping booking, not the peak at one instant, so long bookings can be refused early. Refine if businesses report it.
 */
export async function slotTaken(ex: Exec, ws: number, starts: ReturnType<typeof sql>, minutes: number, staff: string | null, capacity: number) {
  const [r] = (await ex.execute(sql`SELECT count(*)::int AS n, count(*) FILTER (WHERE staff = ${staff}::text)::int AS same FROM biz_booking WHERE workspace_id = ${ws} AND status = 'booked'
    AND starts_at < ${starts} + make_interval(mins => ${minutes}::int) AND starts_at + make_interval(mins => duration_min) > ${starts}`)).rows as { n: number; same: number }[];
  return r.same > 0 || r.n >= capacity;
}

/** Money that should be in the drawer: opening float, cash sales, down payments, cash debt payments and manual cash in or out. */
export async function drawerCash(ex: Exec, shiftId: number): Promise<number> {
  const [r] = (await ex.execute(sql`SELECT (
      s.open_cash
      + coalesce((SELECT sum(CASE method WHEN 'cash' THEN total WHEN 'debt' THEN paid ELSE 0 END) FROM biz_sale WHERE shift_id = s.id AND voided_at IS NULL), 0)
      + coalesce((SELECT sum(p.amount) FROM biz_payment p JOIN biz_sale x ON x.id = p.sale_id WHERE p.shift_id = s.id AND p.method = 'cash' AND x.voided_at IS NULL), 0)
      + coalesce((SELECT sum(amount) FROM biz_cash WHERE shift_id = s.id), 0))::float8 AS n
    FROM biz_shift s WHERE s.id = ${shiftId}`)).rows as { n: number }[];
  return r.n;
}

export type Settings = { workspace_id: number; public_id: string; business_name: string; currency: string; timezone: string; phone: string | null; address: string | null; booking_open: boolean; capacity: number; open_time: string; close_time: string; tax_pct: number; service_pct: number; google_review_url: string | null };

export async function settingsFor(ws: number): Promise<Settings> {
  await ensureBiz();
  await db.execute(sql`INSERT INTO biz_settings (workspace_id, public_id, business_name)
    SELECT id, ${randomBytes(9).toString("base64url")}, name FROM workspace WHERE id = ${ws} ON CONFLICT (workspace_id) DO NOTHING`);
  const row = (await db.execute(sql`SELECT *, tax_pct::float8 AS tax_pct, service_pct::float8 AS service_pct FROM biz_settings WHERE workspace_id = ${ws}`)).rows[0] as Settings & { receipt_logo?: string };
  delete row.receipt_logo; // only the receipt needs the picture
  return row;
}

export async function settingsByPublicId(id: string): Promise<(Settings & { plans: Plans }) | null> {
  await ensureBiz();
  const row = (await db.execute(sql`SELECT s.*, ${plansSql} AS plans FROM biz_settings s JOIN workspace w ON w.id = s.workspace_id WHERE s.public_id = ${id}`)).rows[0] as (Settings & { plans: Plans }) | undefined;
  return row ? { ...row, plans: plansOf(row.plans) } : null;
}
