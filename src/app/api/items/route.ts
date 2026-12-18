import { desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/db";
import { feedback } from "@/db/schema";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await ensureSchema();
  const cat = new URL(req.url).searchParams.get("category");
  const q = db.select().from(feedback).where(cat ? eq(feedback.category, cat) : sql`true`)
    .orderBy(sql`${feedback.urgency} DESC NULLS LAST`, desc(feedback.id)).limit(200);
  const [items, stats] = await Promise.all([
    q,
    db.execute(sql`SELECT status, count(*)::int AS n FROM feedback GROUP BY status`),
  ]);
  const byCat = await db.execute(sql`SELECT category, count(*)::int AS n FROM feedback WHERE status='done' GROUP BY category ORDER BY n DESC`);
  return NextResponse.json({ items, stats: stats.rows, categories: byCat.rows });
}
