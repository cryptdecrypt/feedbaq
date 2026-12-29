import { and, desc, eq, getTableColumns, isNull, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, ensureSchema, getTopics } from "@/db";
import { feedback } from "@/db/schema";
import { guard } from "@/lib/auth";
import { monthlyLimit, usedThisMonth } from "@/lib/plans";
import { DECISIONS, decide } from "@/lib/decision";
import { getBonus } from "@/lib/promo";
import type { Labels } from "@/lib/rubric";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  await ensureSchema();
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 100), dec = sp.get("decision"), cat = sp.get("category"), top = sp.get("topic"), wf = sp.get("workflow"), mine = sp.get("mine");
  const ws = g.user.workspaceId;
  // Backfill: reviews classified before the decision layer existed get a decision on first read.
  const stale = await db.select().from(feedback).where(and(eq(feedback.workspaceId, ws), eq(feedback.status, "done"), isNull(feedback.decision))).limit(2000);
  for (const r of stale) {
    const d = decide({ category: r.category, urgency: r.urgency, sentiment: r.sentiment, churnRisk: r.churnRisk, needsHuman: r.needsHuman, labels: r.labels as Labels | null });
    await db.update(feedback).set({ decision: d.decision, decisionUnsure: d.unsure }).where(eq(feedback.id, r.id));
  }
  const conds = [
    eq(feedback.workspaceId, ws),
    dec && (DECISIONS as readonly string[]).includes(dec) ? eq(feedback.decision, dec) : undefined,
    cat ? eq(feedback.category, cat) : undefined,
    top ? sql`${feedback.topics} ? ${top}` : undefined,
    wf ? eq(feedback.workflow, wf) : undefined,
    mine ? eq(feedback.assigneeId, g.user.id) : undefined,
    q ? sql`${feedback.text} ILIKE ${"%" + q.replace(/[\\%_]/g, "\\$&") + "%"}` : undefined,
  ].filter(Boolean);
  const where = conds.length ? sql.join(conds as ReturnType<typeof sql>[], sql` AND `) : sql`true`;
  const [items, stats, byCat, byTopic, byWf, topics, byDec, byRating] = await Promise.all([
    db.select({ ...getTableColumns(feedback), notes: sql<number>`(SELECT count(*)::int FROM note WHERE note.feedback_id = ${feedback.id})` })
      .from(feedback).where(where).orderBy(sql`CASE ${feedback.decision} WHEN 'escalate' THEN 0 WHEN 'reply' THEN 1 WHEN 'idea' THEN 2 WHEN 'thank' THEN 3 WHEN 'none' THEN 4 WHEN 'ignore' THEN 5 ELSE 6 END`, sql`${feedback.urgency} DESC NULLS LAST`, desc(feedback.id)).limit(200),
    db.execute(sql`SELECT status, count(*)::int AS n FROM feedback WHERE workspace_id = ${ws} GROUP BY status`),
    db.execute(sql`SELECT category, count(*)::int AS n FROM feedback WHERE workspace_id = ${ws} AND status='done' GROUP BY category ORDER BY n DESC`),
    db.execute(sql`SELECT t AS key, count(*)::int AS n, round(avg(f.sentiment)::numeric,2)::float AS sentiment
                   FROM feedback f, jsonb_array_elements_text(f.topics) t WHERE f.workspace_id = ${ws} AND f.status='done' GROUP BY t ORDER BY n DESC`),
    db.execute(sql`SELECT workflow, count(*)::int AS n FROM feedback WHERE workspace_id = ${ws} AND status='done' GROUP BY workflow`),
    getTopics(ws),
    db.execute(sql`SELECT decision, count(*)::int AS n, count(*) FILTER (WHERE decision_unsure)::int AS unsure FROM feedback WHERE workspace_id = ${ws} AND status='done' GROUP BY decision`),
    db.execute(sql`SELECT rating, count(*)::int AS n FROM feedback WHERE workspace_id = ${ws} AND rating IS NOT NULL GROUP BY rating`),
  ]);
  const usage = { plan: g.user.plans.echora, used: await usedThisMonth(ws), limit: monthlyLimit(g.user.plans.echora), bonus: await getBonus(ws) };
  return NextResponse.json({ items, stats: stats.rows, categories: byCat.rows, topicStats: byTopic.rows, workflowStats: byWf.rows, decisionStats: byDec.rows, ratingStats: byRating.rows, topics, me: g.user, usage });
}
