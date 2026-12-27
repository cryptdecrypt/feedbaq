import { and, eq, sql } from "drizzle-orm";
import { db, getTopics } from "@/db";
import { feedback } from "@/db/schema";
import { getClassifier, JevError } from "@/lib/jev";
import { buildQuestions, derive } from "@/lib/rubric";
import { decide } from "@/lib/decision";
import { addBonus, maybeRewardReferral, takeBonus } from "@/lib/promo";
import { addUsage, monthlyLimit, planKey, usedThisMonth } from "@/lib/plans";
import { applyRules } from "@/lib/rules";
import { notifyEscalation } from "@/lib/notify";

const running = new Map<number, Promise<unknown>>();

/** Analyses newly arrived reviews until none are left or the plan limit is reached. Never throws: reviews just stay pending. */
export async function classifyNew(ws: number) {
  try {
    const plan = ((await db.execute(sql`SELECT ${planKey} AS plan FROM workspace w WHERE w.id = ${ws}`)).rows[0] as { plan: string }).plan;
    for (let i = 0; i < 20; i++) { const r = await classifyPending(ws, plan, 25); if (r.remaining === 0 || r.stopped || r.done === 0) break; }
  } catch (e) { console.error("auto classify:", (e as Error).message); }
}
const retrying = new Set<number>();
/** Reviews that arrived by themselves and are still waiting (the service refused or the app restarted). Called by the scheduler; does not block it. */
export async function retryPending() {
  const r = await db.execute(sql`SELECT w.id, ${planKey} AS plan FROM workspace w WHERE w.plan <> 'suspended' AND EXISTS
    (SELECT 1 FROM feedback f WHERE f.workspace_id = w.id AND f.status = 'pending' AND f.auto_classify AND f.created_at < now() - interval '2 minutes') ORDER BY random() LIMIT 5`);
  for (const w of r.rows as { id: number; plan: string }[]) {
    if (retrying.has(w.id)) continue;
    retrying.add(w.id);
    void classifyPending(w.id, w.plan, 25, true).catch((e) => console.error("retry classify:", (e as Error).message)).finally(() => retrying.delete(w.id));
  }
}
/** Classifies up to `batch` pending reviews of a workspace: decision, rules, escalation alert. Shared by the inbox button and the scheduler. */
export function classifyPending(ws: number, plan: string, batch = 25, onlyAuto = false) {
  const next = (running.get(ws) ?? Promise.resolve()).then(() => run(ws, plan, batch, onlyAuto));
  running.set(ws, next.catch(() => {}));
  return next;
}

async function run(ws: number, plan: string, batch: number, onlyAuto: boolean) {
  if (plan === "suspended") return { done: 0, failed: 0, remaining: 0, stopped: "Your free Pro period has ended. Choose a plan on the Billing page to continue." };
  const clf = getClassifier();
  const topics = await getTopics(ws);
  const limit = monthlyLimit(plan);
  let used = limit == null ? 0 : await usedThisMonth(ws);
  const questions = buildQuestions(topics);
  const pending = await db.select().from(feedback).where(and(eq(feedback.workspaceId, ws), eq(feedback.status, "pending"), onlyAuto ? eq(feedback.autoClassify, true) : undefined)).limit(batch);
  let done = 0, failed = 0, stopped: string | null = null;

  for (const row of pending) {
    const overLimit = limit != null && used >= limit;
    if (overLimit && !(await takeBonus(ws, 1))) { stopped = `Monthly limit of ${limit} reviews reached for your plan. Redeem a promo code, invite a friend, or upgrade to continue.`; break; }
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
      if (overLimit) await addBonus(ws, 1); // nothing was analysed, so the credit goes back
      if (e instanceof JevError && e.fatal) { stopped = e.message; break; }
      await db.update(feedback).set({ status: "error", error: String((e as Error).message).slice(0, 120) }).where(eq(feedback.id, row.id));
      failed++;
    }
  }
  if (done > 0) await maybeRewardReferral(ws).catch(() => {});
  const [{ remaining }] = await db.select({ remaining: sql<number>`count(*)::int` }).from(feedback).where(and(eq(feedback.workspaceId, ws), eq(feedback.status, "pending")));
  return { done, failed, remaining, stopped };
}
