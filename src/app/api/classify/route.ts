import { and, eq, sql } from "drizzle-orm";
import { notifyEscalation } from "@/lib/notify";
import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { db, ensureSchema, getTopics } from "@/db";
import { feedback } from "@/db/schema";
import { getClassifier, JevError } from "@/lib/jev";
import { buildQuestions, derive } from "@/lib/rubric";
import { decide } from "@/lib/decision";
import { maybeRewardReferral, takeBonus } from "@/lib/promo";
import { addUsage, monthlyLimit, usedThisMonth } from "@/lib/plans";
import { applyRules } from "@/lib/rules";

export const runtime = "nodejs";
export const maxDuration = 120;
const BATCH = 25; // per panggilan, UI memanggil berulang

export async function POST(req: Request) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  let clf;
  try {
    clf = getClassifier();
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }

  const ws = g.user.workspaceId;
  const topics = await getTopics(ws);
  const limit = monthlyLimit(g.user.plan);
  let used = limit == null ? 0 : await usedThisMonth(ws);
  const questions = buildQuestions(topics);
  const pending = await db.select().from(feedback).where(and(eq(feedback.workspaceId, ws), eq(feedback.status, "pending"))).limit(BATCH);
  let done = 0, failed = 0, stopped: string | null = null;

  for (const row of pending) {
    if (limit != null && used >= limit && !(await takeBonus(ws, 1))) { stopped = `Monthly limit of ${limit} reviews reached for your plan. Redeem a promo code, invite a friend, or upgrade to continue.`; break; }
    try {
      const l = await clf.classify(row.text, questions);
      const d = derive(l, topics);
      const dec = decide({ category: d.category, urgency: l.urgency ?? null, sentiment: l.sentiment ?? null, churnRisk: l.churn_risk ?? null, needsHuman: d.needsHuman, labels: l });
      await db.update(feedback).set({
        status: "done", labels: l, category: d.category, topics: d.topics, urgency: l.urgency, sentiment: l.sentiment,
        churnRisk: l.churn_risk, needsHuman: d.needsHuman, decision: dec.decision, decisionUnsure: dec.unsure, error: null,
      }).where(eq(feedback.id, row.id));
      done++; used++;
      await addUsage(ws);
      if (dec.decision === "escalate") await notifyEscalation(ws, row.text, row.rating).catch(() => {});
      if (row.workflow === "new" && row.assigneeId == null)
        await applyRules(ws, row.id, row.text, { urgency: l.urgency ?? 0, sentiment: l.sentiment ?? 2, category: d.category, needsHuman: d.needsHuman });
    } catch (e) {
      if (e instanceof JevError && e.fatal) { stopped = e.message; break; }
      await db.update(feedback).set({ status: "error", error: String((e as Error).message).slice(0, 120) }).where(eq(feedback.id, row.id));
      failed++;
    }
  }
  if (done > 0) await maybeRewardReferral(ws).catch(() => {});
  const [{ remaining }] = await db.select({ remaining: sql<number>`count(*)::int` }).from(feedback).where(and(eq(feedback.workspaceId, ws), eq(feedback.status, "pending")));
  return NextResponse.json({ done, failed, remaining, stopped });
}
