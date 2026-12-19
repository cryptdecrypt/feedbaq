import Papa from "papaparse";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { classifyPending } from "@/lib/pipeline";
import { insertRows, parseDate, pickColumns, type Row } from "@/lib/importer";
import { safeGet } from "@/lib/safefetch";

export type SourceType = "feed_url";
export const SCHEDULES = { hourly: 60, daily: 1440, weekly: 10080 } as const;
export async function fetchFeedUrl(url: string): Promise<{ rows: Row[] } | { error: string }> {
  const g = await safeGet(url);
  if (!g.ok) return { error: g.error };
  const parsed = Papa.parse<Record<string, string>>(g.text, { header: true, skipEmptyLines: true });
  const cols = parsed.meta.fields ?? [];
  const pick = pickColumns(cols);
  if (!cols.length || !pick.text) return { error: `No review text column found. Name one column: ${pick.textCols.slice(0, 5).join(", ")}.` };
  const dateCol = cols.find((c) => ["date", "created", "created at", "review date", "timestamp", "tanggal"].includes(c.trim().toLowerCase()));
  const rows = parsed.data.slice(0, 5000).map((r) => {
    const body = (r[pick.text!] ?? "").trim(), title = pick.title ? (r[pick.title] ?? "").trim() : "";
    const rating = pick.rating ? parseFloat(r[pick.rating]) : NaN;
    return { text: title && body && !body.startsWith(title) ? `${title}. ${body}` : body || title, rating: Number.isFinite(rating) ? rating : null, createdAt: dateCol ? parseDate(r[dateCol], "auto") : null };
  });
  return { rows };
}

type Src = { id: number; workspace_id: number; type: SourceType; config: Record<string, string>; every_minutes: number; fail_count: number };

/** Pull one source, store new reviews, then classify what arrived. Never throws. */
export async function runSource(s: Src): Promise<{ added: number; error?: string }> {
  let rows: Row[] = [], error: string | undefined;
  try {
    const r = await fetchFeedUrl(s.config.url);
    if ("error" in r) error = r.error; else rows = r.rows;
  } catch (e) { error = (e as Error).message.slice(0, 160); }

  let added = 0;
  if (!error) added = (await insertRows(s.workspace_id, "csv", rows)).inserted;
  const fails = error ? s.fail_count + 1 : 0;
  await db.execute(sql`UPDATE source_conn SET last_run_at = now(), last_status = ${error ? "error" : "ok"}, last_error = ${error ?? null}, last_new = ${added},
    total_new = total_new + ${added}, fail_count = ${fails}, enabled = ${fails < 5} WHERE id = ${s.id}`);
  if (!error && added > 0) {
    try {
      const plan = ((await db.execute(sql`SELECT plan FROM workspace WHERE id = ${s.workspace_id}`)).rows[0] as { plan: string }).plan;
      for (let i = 0; i < 8; i++) { const r = await classifyPending(s.workspace_id, plan, 25); if (r.remaining === 0 || r.stopped || r.done === 0) break; }
    } catch { /* classification problems must not fail the pull; reviews stay pending */ }
  }
  return { added, error };
}

/** Claims and runs every source whose time has come (max 5 per tick). Also ends expired Pro trials. */
export async function runDueSources() {
  await db.execute(sql`UPDATE workspace SET plan = 'suspended', pro_until = NULL WHERE pro_until IS NOT NULL AND pro_until < now() AND paddle_sub_id IS NULL`);
  const due = await db.execute(sql`UPDATE source_conn SET next_run_at = now() + (every_minutes || ' minutes')::interval
    WHERE id IN (SELECT id FROM source_conn WHERE enabled AND next_run_at <= now() AND workspace_id NOT IN (SELECT id FROM workspace WHERE plan = 'suspended') ORDER BY next_run_at LIMIT 5 FOR UPDATE SKIP LOCKED)
    RETURNING id, workspace_id, type, config, every_minutes, fail_count`);
  for (const s of due.rows as Src[]) await runSource(s);
}
