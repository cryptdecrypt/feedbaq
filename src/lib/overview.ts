import { sql } from "drizzle-orm";
import { db, getTopics } from "@/db";

const rows = async <T>(q: ReturnType<typeof sql>) => (await db.execute(q)).rows as T[];

export type Overview = {
  yesterday: number;
  week: { day: string; total: number }[];
  best: { name: string; qty: number }[];
  review: { count: number; prevCount: number; rating: number | null; prevRating: number | null; need: number; handled: number };
  complaints: { label: string; n: number }[];
  attention: { id: number; text: string; decision: "escalate" | "reply" }[];
  connected: boolean; alerts: boolean;
};

/** Numbers behind the overview page: sales for the last 7 days, reviews for the last 30 against the 30 before. */
export async function overview(ws: number, tz: string): Promise<Overview> {
  const today = sql`(now() AT TIME ZONE ${tz})::date`;
  const day = (col: ReturnType<typeof sql>) => sql`(${col} AT TIME ZONE ${tz})::date`;
  const recent = sql`created_at >= now() - interval '30 days'`;
  const before = sql`created_at >= now() - interval '60 days' AND created_at < now() - interval '30 days'`;
  const [week, best, [review], tagged, attention, [flags], topics] = await Promise.all([
    rows<{ day: string; total: number }>(sql`SELECT to_char(d, 'YYYY-MM-DD') AS day, coalesce(sum(x.total),0)::float8 AS total
      FROM generate_series(${today} - 6, ${today}, interval '1 day') AS d
      LEFT JOIN biz_sale x ON x.workspace_id = ${ws} AND x.voided_at IS NULL AND ${day(sql`x.created_at`)} = d::date
      GROUP BY d ORDER BY d`),
    rows<{ name: string; qty: number }>(sql`SELECT l.name, sum(l.qty)::int AS qty FROM biz_sale_line l JOIN biz_sale x ON x.id = l.sale_id
      WHERE x.workspace_id = ${ws} AND x.voided_at IS NULL AND ${day(sql`x.created_at`)} > ${today} - 7 GROUP BY l.name ORDER BY qty DESC, l.name LIMIT 5`),
    rows<Overview["review"]>(sql`SELECT
      count(*) FILTER (WHERE ${recent})::int AS count, count(*) FILTER (WHERE ${before})::int AS "prevCount",
      avg(rating) FILTER (WHERE ${recent})::float8 AS rating, avg(rating) FILTER (WHERE ${before})::float8 AS "prevRating",
      count(*) FILTER (WHERE ${recent} AND decision IN ('escalate','reply'))::int AS need,
      count(*) FILTER (WHERE ${recent} AND decision IN ('escalate','reply') AND workflow IN ('replied','resolved'))::int AS handled
      FROM feedback WHERE workspace_id = ${ws}`),
    rows<{ key: string; n: number }>(sql`SELECT t AS key, count(*)::int AS n FROM feedback, jsonb_array_elements_text(topics) AS t
      WHERE workspace_id = ${ws} AND ${recent} AND decision IN ('escalate','reply') AND jsonb_typeof(topics) = 'array' GROUP BY t ORDER BY n DESC, t LIMIT 3`),
    rows<Overview["attention"][number]>(sql`SELECT id, left(text, 140) AS text, decision FROM feedback
      WHERE workspace_id = ${ws} AND decision IN ('escalate','reply') AND workflow = 'new'
      ORDER BY (decision = 'escalate') DESC, urgency DESC NULLS LAST, id DESC LIMIT 3`),
    rows<{ connected: boolean; alerts: boolean }>(sql`SELECT
      EXISTS (SELECT 1 FROM source_conn WHERE workspace_id = ${ws}) AS connected,
      (coalesce(webhook_url,'') <> '' OR coalesce(discord_url,'') <> '' OR telegram_chat IS NOT NULL) AS alerts FROM workspace WHERE id = ${ws}`),
    getTopics(ws),
  ]);
  const yesterday = week.at(-2)?.total ?? 0;
  const complaints = tagged.map((x) => ({ label: topics.find((t) => t.key === x.key)?.label ?? x.key, n: x.n }));
  return { yesterday, week, best, review, complaints, attention, connected: flags?.connected ?? false, alerts: flags?.alerts ?? false };
}
