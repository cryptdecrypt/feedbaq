import { createHash } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { feedback } from "@/db/schema";

export const SOURCES = ["csv", "trustpilot", "appstore", "playstore", "woocommerce", "api", "form", "google"] as const;
export type Source = (typeof SOURCES)[number];

const TEXT_COLS = ["text", "review", "content", "body", "comment", "feedback", "message", "review text", "review content", "review body", "ulasan"];
const TITLE_COLS = ["title", "review title", "headline"];
const RATING_COLS = ["rating", "score", "stars", "star rating", "review stars"];

/** Guess the platform from the export's header names. */
export function detectSource(cols: string[]): Source {
  const c = cols.map((x) => x.trim().toLowerCase());
  if (c.includes("review stars") || c.includes("review content") || c.includes("review created (utc)")) return "trustpilot";
  if (c.includes("package name") || c.includes("review submit date and time") || c.includes("app version code")) return "playstore";
  if (c.includes("app store version") || c.includes("app apple id") || c.includes("territory")) return "appstore";
  return "csv";
}

export function pickColumns(cols: string[]) {
  const find = (cands: string[]) => cols.find((c) => cands.includes(c.trim().toLowerCase()));
  return { text: find(TEXT_COLS), title: find(TITLE_COLS), rating: find(RATING_COLS), textCols: TEXT_COLS };
}

export type Row = { text: string; rating: number | null; createdAt?: Date | null; /** The platform's id of the review, needed to answer it. */ extId?: string };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * Insert deduplicated rows for a workspace; only text + rating are stored (no reviewer names).
 * The same words on a different date are a different review. `auto` marks rows the scheduler may analyse again if a first try failed.
 */
export async function insertRows(workspaceId: number, source: Source, rows: Row[], auto = false, sourceId: number | null = null) {
  const all = rows
    .map((r) => ({ ...r, text: r.text.trim().slice(0, 5000) }))
    .filter((r) => r.text.length > 0);
  // Dated rows stored before the date was part of the hash: keyed by text alone, so match them by timestamp and do not import them twice.
  const old = new Map<string, number>();
  const dated = all.filter((r) => r.createdAt && source !== "form").map((r) => sha(r.text));
  for (let i = 0; i < dated.length; i += 500) {
    const found = await db.select({ h: feedback.textHash, at: feedback.createdAt }).from(feedback).where(and(eq(feedback.workspaceId, workspaceId), inArray(feedback.textHash, dated.slice(i, i + 500))));
    for (const f of found) old.set(f.h, f.at.getTime());
  }
  const clean = all
    .filter((r) => !r.createdAt || source === "form" || old.get(sha(r.text)) !== r.createdAt.getTime())
    .map((r) => ({
      workspaceId,
      text: r.text,
      textHash: sha(r.createdAt ? `${r.text}|${r.createdAt.toISOString()}` : r.text),
      source,
      autoClassify: auto,
      ...(sourceId && r.extId ? { extId: r.extId, sourceId } : {}),
      ...(r.createdAt ? { createdAt: r.createdAt } : {}),
      rating: r.rating != null && r.rating >= 1 && r.rating <= 5 ? Math.round(r.rating) : null,
    }));
  let inserted = 0;
  for (let i = 0; i < clean.length; i += 500) {
    const res = await db.insert(feedback).values(clean.slice(i, i + 500)).onConflictDoNothing().returning({ id: feedback.id });
    inserted += res.length;
  }
  // Reviews pulled before their id was kept, or by a source that was removed and added again: attach it now.
  const known = sourceId ? clean.filter((r) => "extId" in r).map((r) => ({ h: r.textHash, e: (r as { extId?: string }).extId })) : [];
  if (known.length) await db.execute(sql`UPDATE feedback f SET ext_id = k.e, source_id = ${sourceId} FROM jsonb_to_recordset(${JSON.stringify(known)}::jsonb) AS k(h text, e text)
    WHERE f.workspace_id = ${workspaceId} AND f.text_hash = k.h AND f.source_id IS NULL`);
  return { received: all.length, inserted, duplicates: all.length - inserted };
}

export const DATE_FORMATS = ["auto", "dmy", "mdy", "unix"] as const;
/** Parse a date cell; returns null when it cannot be read or is in the future / before 2000. */
export function parseDate(v: string | undefined, fmt: string): Date | null {
  const t = (v ?? "").trim();
  if (!t) return null;
  let d: Date | null = null;
  if (fmt === "unix") { const n = Number(t); if (Number.isFinite(n)) d = new Date(n < 1e12 ? n * 1000 : n); }
  else if (fmt === "dmy" || fmt === "mdy") {
    const m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
      const [a, b] = [Number(m[1]), Number(m[2])];
      const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
      const day = fmt === "dmy" ? a : b, mon = (fmt === "dmy" ? b : a) - 1;
      d = new Date(Date.UTC(y, mon, day, Number(m[4] ?? 0), Number(m[5] ?? 0), Number(m[6] ?? 0)));
    }
  } else d = /^(1[3-9]|2\d|3[01])[./-]\d{1,2}[./-]/.test(t) ? parseDate(t, "dmy") : new Date(t); // 25/12/2026 can only be day first
  if (!d || Number.isNaN(d.getTime()) || d.getFullYear() < 2000 || d.getTime() > Date.now() + 86_400_000) return null;
  return d;
}
