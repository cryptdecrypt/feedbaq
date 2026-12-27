import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { rateLimited } from "@/lib/auth";
import { settingsByPublicId, slotTaken } from "@/lib/biz";
import { bizLimit, monthlyLimit } from "@/lib/plans";
import { insertRows } from "@/lib/importer";
import { classifyPending } from "@/lib/pipeline";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ slug: string }> };
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("review"), rating: z.number().int().min(1).max(5), text: z.string().trim().min(3).max(2000), website: z.string().max(0).default("") }),
  z.object({ action: z.literal("book"), name: z.string().trim().min(1).max(80), phone: z.string().trim().regex(/^[0-9+ ()-]{6,30}$/), itemId: z.number().int().positive(), starts: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/), note: z.string().trim().max(300).default(""), website: z.string().max(0).default("") }),
]);

/** Public: only the business name, and the service list when online booking is open. */
export async function GET(_req: Request, ctx: Ctx) {
  const s = await settingsByPublicId((await ctx.params).slug);
  if (!s || s.plan === "suspended") return fail("Not found", 404);
  const services = s.booking_open ? (await db.execute(sql`SELECT id, name, price::float8 AS price, coalesce(duration_min,60) AS duration FROM biz_item WHERE workspace_id=${s.workspace_id} AND kind='service' AND active ORDER BY name LIMIT 100`)).rows : [];
  return NextResponse.json({ name: s.business_name, googleUrl: s.google_review_url, currency: s.currency, bookingOpen: s.booking_open, openTime: s.open_time, closeTime: s.close_time, services });
}

export async function POST(req: Request, ctx: Ctx) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail("Invalid origin", 403);
  const s = await settingsByPublicId((await ctx.params).slug);
  if (!s || s.plan === "suspended") return fail("Not found", 404);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail(s.currency === "IDR" ? "Periksa kembali isian Anda." : "Please check the form.");
  const b = p.data;
  // Customers of a rupiah business read Indonesian.
  const say = (en: string, id: string) => (s.currency === "IDR" ? id : en);
  if (rateLimited(`public|${b.action}|${s.workspace_id}|${req.headers.get("x-forwarded-for") ?? "local"}`)) return fail(say("Too many attempts. Please try again later.", "Terlalu banyak percobaan. Coba lagi nanti."), 429);

  if (b.action === "review") {
    // Cap per business so a flood from many addresses cannot use up the monthly review allowance.
    const [n] = (await db.execute(sql`SELECT count(*)::int AS today FROM feedback WHERE workspace_id=${s.workspace_id} AND source='form' AND created_at > now() - interval '1 day'`)).rows as { today: number }[];
    const limit = monthlyLimit(s.plan);
    const [m] = (await db.execute(sql`SELECT count(*)::int AS n FROM feedback WHERE workspace_id=${s.workspace_id} AND source='form' AND created_at >= (date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')`)).rows as { n: number }[];
    if (n.today >= 50 || (limit != null && m.n >= Math.floor(limit / 2))) return fail(say("This business has received many reviews today. Please try again tomorrow.", "Ulasan hari ini sudah penuh. Silakan coba lagi besok."), 429);
    await insertRows(s.workspace_id, "form", [{ text: b.text, rating: b.rating, createdAt: new Date() }], true);
    // Decide it in the background so the customer is not kept waiting.
    void classifyPending(s.workspace_id, s.plan, 5).catch((e) => console.error("public review:", (e as Error).message));
    return NextResponse.json({ ok: true });
  }

  if (!s.booking_open) return fail(say("Online booking is closed.", "Pemesanan online sedang ditutup."), 403);
  const item = (await db.execute(sql`SELECT id, coalesce(duration_min,60) AS duration FROM biz_item WHERE id=${b.itemId} AND workspace_id=${s.workspace_id} AND kind='service' AND active`)).rows[0] as { id: number; duration: number } | undefined;
  if (!item) return fail(say("That service is not available.", "Layanan itu tidak tersedia."), 404);
  const cap = bizLimit(s.plan, "bookings");
  const [used] = (await db.execute(sql`SELECT count(*)::int AS n FROM biz_booking WHERE workspace_id=${s.workspace_id} AND source='online' AND status <> 'cancelled'
    AND created_at >= (date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')`)).rows as { n: number }[];
  if (cap != null && used.n >= cap) return fail(say("This business cannot take online bookings right now. Please contact them directly.", "Pemesanan online sedang tidak bisa. Silakan hubungi langsung."), 429);
  const from = b.starts.slice(11), minutes = Number(from.slice(0, 2)) * 60 + Number(from.slice(3)) + item.duration;
  const closes = Number(s.close_time.slice(0, 2)) * 60 + Number(s.close_time.slice(3));
  if (from < s.open_time || minutes > closes) return fail(say(`Choose a time between ${s.open_time} and ${s.close_time}, so the service ends before closing.`, `Pilih jam antara ${s.open_time} dan ${s.close_time}, supaya layanan selesai sebelum tutup.`));
  const starts = sql`(${b.starts}::timestamp AT TIME ZONE ${s.timezone})`;
  const [w] = (await db.execute(sql`SELECT (${starts} > now() AND ${starts} < now() + interval '90 days') AS ok,
    (SELECT count(*)::int FROM biz_booking WHERE workspace_id=${s.workspace_id} AND source='online' AND created_at > now() - interval '1 day') AS today`)).rows as { ok: boolean; today: number }[];
  if (!w.ok) return fail(say("Choose a time in the next 90 days.", "Pilih waktu dalam 90 hari ke depan."));
  if (w.today >= 100) return fail(say("This business cannot take more online bookings today. Please call them.", "Pemesanan online hari ini sudah penuh. Silakan telepon."), 429);
  const free = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(7422, ${s.workspace_id})`);
    if (await slotTaken(tx, s.workspace_id, starts, item.duration, null, s.capacity)) return false;
    // Always a new customer record: a stranger typing a known phone number must not attach to, or change, that customer.
    const c = (await tx.execute(sql`INSERT INTO biz_customer (workspace_id, name, phone, notes, source) VALUES (${s.workspace_id}, ${b.name}, ${b.phone}, 'From online booking', 'online') RETURNING id`)).rows[0] as { id: number };
    await tx.execute(sql`INSERT INTO biz_booking (workspace_id, customer_id, item_id, starts_at, duration_min, note, source) VALUES (${s.workspace_id}, ${c.id}, ${item.id}, ${starts}, ${item.duration}, ${b.note || null}, 'online')`);
    return true;
  });
  if (!free) return fail(say("That time is already taken. Please choose another.", "Jam itu sudah terisi. Pilih jam lain."), 409);
  return NextResponse.json({ ok: true });
}
