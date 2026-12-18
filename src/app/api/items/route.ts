import { desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, ensureSchema, getTopics } from "@/db";
import { feedback } from "@/db/schema";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await ensureSchema();
  const sp = new URL(req.url).searchParams;
  const cat = sp.get("category"), top = sp.get("topic");
  const where = cat ? eq(feedback.category, cat) : top ? sql`${feedback.topics} ? ${top}` : sql`true`;
  const [items, stats, byCat, byTopic, topics] = await Promise.all([
    db.select().from(feedback).where(where).orderBy(sql`${feedback.urgency} DESC NULLS LAST`, desc(feedback.id)).limit(200),
    db.execute(sql`SELECT status, count(*)::int AS n FROM feedback GROUP BY status`),
    db.execute(sql`SELECT category, count(*)::int AS n FROM feedback WHERE status='done' GROUP BY category ORDER BY n DESC`),
    db.execute(sql`SELECT t AS key, count(*)::int AS n, round(avg(f.sentiment)::numeric,2)::float AS sentiment
                   FROM feedback f, jsonb_array_elements_text(f.topics) t WHERE f.status='done' GROUP BY t ORDER BY n DESC`),
    getTopics(),
  ]);
  return NextResponse.json({ items, stats: stats.rows, categories: byCat.rows, topicStats: byTopic.rows, topics });
}
