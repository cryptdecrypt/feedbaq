import { csvCell } from "@/lib/csv";
import { audit, guard } from "@/lib/auth";
import { REVIEW_HEAD, reviewRows } from "@/lib/exports";

export const runtime = "nodejs";


export async function GET() {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  const rows = await reviewRows(g.user.workspaceId);
  const lines = [REVIEW_HEAD.join(","), ...rows.map((x) => x.map(csvCell).join(","))];
  await audit(g.user.id, "items.exported", String(rows.length));
  return new Response("\uFEFF" + lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="feedbaq-export.csv"', "Cache-Control": "no-store" },
  });
}
