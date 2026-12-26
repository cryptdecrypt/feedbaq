import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";

export const METHODS = ["cash", "qris", "transfer", "card"] as const;
export const BOOKING_STATUS = ["booked", "done", "cancelled", "no_show"] as const;

let ready: Promise<unknown> | null = null;
/** Tables of the business modules. Every table hangs off workspace with ON DELETE CASCADE. */
export function ensureBiz() {
  ready ??= ensureSchema().then(() => db.execute(sql.raw(`
    CREATE TABLE IF NOT EXISTS biz_settings (
      workspace_id INTEGER PRIMARY KEY REFERENCES workspace(id) ON DELETE CASCADE, public_id TEXT NOT NULL UNIQUE,
      business_name TEXT NOT NULL, currency TEXT NOT NULL DEFAULT 'IDR', timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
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
    CREATE INDEX IF NOT EXISTS biz_sale_customer_idx ON biz_sale(customer_id);
    CREATE INDEX IF NOT EXISTS biz_booking_customer_idx ON biz_booking(customer_id);
    CREATE INDEX IF NOT EXISTS biz_sale_line_sale_idx ON biz_sale_line(sale_id);
    CREATE INDEX IF NOT EXISTS biz_sale_ws_idx ON biz_sale(workspace_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS biz_booking_ws_idx ON biz_booking(workspace_id, starts_at);
    CREATE INDEX IF NOT EXISTS biz_customer_ws_idx ON biz_customer(workspace_id, name);
  `))).catch((e) => { ready = null; throw e; });
  return ready;
}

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

export type Settings = { workspace_id: number; public_id: string; business_name: string; currency: string; timezone: string; phone: string | null; address: string | null; booking_open: boolean; capacity: number; open_time: string; close_time: string };

export async function settingsFor(ws: number): Promise<Settings> {
  await ensureBiz();
  await db.execute(sql`INSERT INTO biz_settings (workspace_id, public_id, business_name)
    SELECT id, ${randomBytes(9).toString("base64url")}, name FROM workspace WHERE id = ${ws} ON CONFLICT (workspace_id) DO NOTHING`);
  return (await db.execute(sql`SELECT * FROM biz_settings WHERE workspace_id = ${ws}`)).rows[0] as Settings;
}

export async function settingsByPublicId(id: string): Promise<(Settings & { plan: string }) | null> {
  await ensureBiz();
  return ((await db.execute(sql`SELECT s.*, w.plan FROM biz_settings s JOIN workspace w ON w.id = s.workspace_id WHERE s.public_id = ${id}`)).rows[0] as (Settings & { plan: string }) | undefined) ?? null;
}
