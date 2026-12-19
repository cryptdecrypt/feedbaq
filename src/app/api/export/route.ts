import { sql } from "drizzle-orm";
import { db } from "@/db";
import { audit, guard } from "@/lib/auth";

export const runtime = "nodejs";

// Prefix cells that a spreadsheet could read as a formula.
const cell = (v: unknown) => {
  let s = v == null ? "" : String(v).replace(/\r?\n/g, " ");
  // Plain numbers stay numbers; anything else that could read as a formula gets a leading apostrophe.
  if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET() {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  const r = await db.execute(sql`SELECT id, text, source, rating, category, decision, decision_unsure, urgency, sentiment, churn_risk, needs_human, topics, workflow, created_at
    FROM feedback WHERE workspace_id = ${g.user.workspaceId} ORDER BY urgency DESC NULLS LAST, id DESC`);
  const head = ["id", "text", "source", "rating", "category", "decision", "decision_unsure", "urgency", "sentiment", "churn_risk", "needs_human", "topics", "workflow", "created_at"];
  const lines = [head.join(",")];
  for (const x of r.rows as Record<string, unknown>[]) {
    lines.push([x.id, x.text, x.source, x.rating, x.category, x.decision, x.decision_unsure, x.urgency, x.sentiment, x.churn_risk, x.needs_human,
      Array.isArray(x.topics) ? x.topics.join(";") : "", x.workflow, x.created_at].map(cell).join(","));
  }
  await audit(g.user.id, "items.exported", String(r.rows.length));
  return new Response("\uFEFF" + lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="feedbaq-export.csv"', "Cache-Control": "no-store" },
  });
}
