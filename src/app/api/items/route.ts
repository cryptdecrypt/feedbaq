import { desc, eq, getTableColumns, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, ensureSchema, getTopics } from "@/db";
import { feedback } from "@/db/schema";
import { guard } from "@/lib/auth";
import { monthlyLimit, usedThisMonth } from "@/lib/plans";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  await ensureSchema();
  const sp = new URL(req.url).searchParams;
  const cat = sp.get("category"), top = sp.get("topic"), wf = sp.get("workflow"), mine = sp.get("mine");
  const ws = g.user.workspaceId;
  const conds = [
    eq(feedback.workspaceId, ws),
    cat ? eq(feedback.category, cat) : undefined,
    top ? sql`${feedback.topics} ? ${top}` : undefined,
    wf ? eq(feedback.workflow, wf) : undefined,
    mine ? eq(feedback.assigneeId, g.user.id) : undefined,
  ].filter(Boolean);
  const where = conds.length ? sql.join(conds as ReturnType<typeof sql>[], sql` AND `) : sql`true`;
  const [items, stats, byCat, byTopic, byWf, topics] = await Promise.all([
    db.select({ ...getTableColumns(feedback), notes: sql<number>`(SELECT count(*)::int FROM note WHERE note.feedback_id = ${feedback.id})` })
      .from(feedback).where(where).orderBy(sql`${feedback.urgency} DESC NULLS LAST`, desc(feedback.id)).limit(200),
    db.execute(sql`SELECT status, count(*)::int AS n FROM feedback WHERE workspace_id = ${ws} GROUP BY status`),
    db.execute(sql`SELECT category, count(*)::int AS n FROM feedback WHERE workspace_id = ${ws} AND status='done' GROUP BY category ORDER BY n DESC`),
    db.execute(sql`SELECT t AS key, count(*)::int AS n, round(avg(f.sentiment)::numeric,2)::float AS sentiment
                   FROM feedback f, jsonb_array_elements_text(f.topics) t WHERE f.workspace_id = ${ws} AND f.status='done' GROUP BY t ORDER BY n DESC`),
    db.execute(sql`SELECT workflow, count(*)::int AS n FROM feedback WHERE workspace_id = ${ws} AND status='done' GROUP BY workflow`),
    getTopics(ws),
  ]);
  const usage = { plan: g.user.plan, used: await usedThisMonth(ws), limit: monthlyLimit(g.user.plan) };
  return NextResponse.json({ items, stats: stats.rows, categories: byCat.rows, topicStats: byTopic.rows, workflowStats: byWf.rows, topics, me: g.user, usage });
}
