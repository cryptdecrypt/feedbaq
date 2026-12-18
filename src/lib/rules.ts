import { sql } from "drizzle-orm";
import { db } from "@/db";
import { mailConfigured, sendMail } from "./mail";

export type Cond = { minUrgency?: number; maxSentiment?: number; categories?: string[]; needsHuman?: boolean };
export type Action = { assigneeId?: number; workflow?: "reviewed" | "replied" | "resolved"; notify?: boolean };
type Facts = { urgency: number; sentiment: number; category: string; needsHuman: boolean };

export function matches(c: Cond, f: Facts): boolean {
  if (c.minUrgency != null && f.urgency < c.minUrgency) return false;
  if (c.maxSentiment != null && f.sentiment > c.maxSentiment) return false;
  if (c.categories?.length && !c.categories.includes(f.category)) return false;
  if (c.needsHuman && !f.needsHuman) return false;
  return Object.keys(c).length > 0; // an empty condition never matches
}

/** Applies the workspace's enabled rules to a freshly classified review. The first matching rule wins. */
export async function applyRules(ws: number, feedbackId: number, text: string, f: Facts) {
  const rules = (await db.execute(sql`SELECT name, cond, action FROM auto_rule WHERE workspace_id = ${ws} AND enabled ORDER BY id`)).rows as
    { name: string; cond: Cond; action: Action }[];
  const hit = rules.find((r) => matches(r.cond, f));
  if (!hit) return;
  const a = hit.action;
  if (a.assigneeId) {
    const ok = await db.execute(sql`SELECT email FROM app_user WHERE id = ${a.assigneeId} AND workspace_id = ${ws}`);
    const u = ok.rows[0] as { email: string } | undefined;
    if (u) {
      await db.execute(sql`UPDATE feedback SET assignee_id = ${a.assigneeId} WHERE id = ${feedbackId} AND workspace_id = ${ws}`);
      if (a.notify && mailConfigured)
        await sendMail(u.email, `New review assigned to you: ${hit.name}`, `Rule "${hit.name}" assigned a review to you:\n\n${text.slice(0, 400)}\n`);
    }
  }
  if (a.workflow) await db.execute(sql`UPDATE feedback SET workflow = ${a.workflow} WHERE id = ${feedbackId} AND workspace_id = ${ws}`);
  await db.execute(sql`INSERT INTO audit_log (workspace_id, action, target, detail) VALUES (${ws}, 'rule.applied', ${String(feedbackId)}, ${JSON.stringify({ rule: hit.name })}::jsonb)`);
}
