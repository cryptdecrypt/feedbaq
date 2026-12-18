import { createHash } from "node:crypto";
import { db } from "@/db";
import { feedback } from "@/db/schema";

export const SOURCES = ["csv", "trustpilot", "appstore", "playstore"] as const;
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

export type Row = { text: string; rating: number | null };

/** Insert deduplicated rows for a workspace; only text + rating are stored (no reviewer names). */
export async function insertRows(workspaceId: number, source: Source, rows: Row[]) {
  const clean = rows
    .map((r) => ({ ...r, text: r.text.trim().slice(0, 5000) }))
    .filter((r) => r.text.length > 0)
    .map((r) => ({
      workspaceId,
      text: r.text,
      textHash: createHash("sha256").update(r.text).digest("hex"),
      source,
      rating: r.rating != null && r.rating >= 1 && r.rating <= 5 ? Math.round(r.rating) : null,
    }));
  let inserted = 0;
  for (let i = 0; i < clean.length; i += 500) {
    const res = await db.insert(feedback).values(clean.slice(i, i + 500)).onConflictDoNothing().returning({ id: feedback.id });
    inserted += res.length;
  }
  return { received: clean.length, inserted, duplicates: clean.length - inserted };
}
