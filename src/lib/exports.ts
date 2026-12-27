import { sql } from "drizzle-orm";
import { db } from "@/db";

/** The rows behind the CSV downloads and the Google Sheets export. */
export const REVIEW_HEAD = ["id", "text", "source", "rating", "category", "decision", "decision_unsure", "urgency", "sentiment", "churn_risk", "needs_human", "topics", "workflow", "created_at"];
export async function reviewRows(ws: number): Promise<unknown[][]> {
  const r = await db.execute(sql`SELECT id, text, source, rating, category, decision, decision_unsure, urgency, sentiment, churn_risk, needs_human, topics, workflow, created_at
    FROM feedback WHERE workspace_id = ${ws} ORDER BY urgency DESC NULLS LAST, id DESC`);
  return (r.rows as Record<string, unknown>[]).map((x) => REVIEW_HEAD.map((k) => (k === "topics" ? (Array.isArray(x.topics) ? x.topics.join(";") : "") : x[k])));
}

export const SALES_HEAD = ["number", "date", "customer", "payment", "items", "subtotal", "discount", "service", "tax", "total", "served_by", "status"];
export async function salesRows(ws: number, timezone: string): Promise<unknown[][]> {
  const r = await db.execute(sql`SELECT x.number, to_char(x.created_at AT TIME ZONE ${timezone}, 'YYYY-MM-DD HH24:MI') AS at, c.name AS customer, x.method,
    (SELECT string_agg(qty || ' x ' || name, '; ') FROM biz_sale_line l WHERE l.sale_id=x.id) AS items, x.subtotal, x.discount, x.service, x.tax, x.total, x.staff,
    CASE WHEN x.voided_at IS NULL THEN '' ELSE 'cancelled' END AS status
    FROM biz_sale x LEFT JOIN biz_customer c ON c.id=x.customer_id WHERE x.workspace_id=${ws} ORDER BY x.number`);
  return (r.rows as Record<string, unknown>[]).map((x) => [x.number, x.at, x.customer, x.method, x.items, x.subtotal, x.discount, x.service, x.tax, x.total, x.staff, x.status]);
}
