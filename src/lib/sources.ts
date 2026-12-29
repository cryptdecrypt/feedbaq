import Papa from "papaparse";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { classifyNew } from "@/lib/pipeline";
import { insertRows, parseDate, pickColumns, type Row } from "@/lib/importer";
import { safeGet } from "@/lib/safefetch";
import { appleToken, fetchAppleReviews, fetchPlayReviews, playToken, fetchTrustpilotReviews, fetchWooReviews, type AppleCreds, type ConnectorType, type PlayCreds, type WooCreds } from "@/lib/connectors";
import { businessAccess, fetchGoogleReviews } from "@/lib/google-business";
import { open } from "@/lib/secrets";
import type { ReplySource } from "@/lib/store-reply";
import { settingsFor } from "@/lib/biz";

export type SourceType = "feed_url" | "google_business" | ConnectorType;
const SOURCE_LABEL: Record<string, "csv" | "appstore" | "playstore" | "trustpilot" | "woocommerce" | "google"> = { google_business: "google", woocommerce: "woocommerce", feed_url: "csv", appstore_connect: "appstore", google_play: "playstore", trustpilot: "trustpilot" };
export const SCHEDULES = { hourly: 60, daily: 1440, weekly: 10080 } as const;
export async function fetchFeedUrl(url: string, dayFirst = false): Promise<{ rows: Row[] } | { error: string }> {
  const g = await safeGet(url);
  if (!g.ok) return { error: g.error };
  const parsed = Papa.parse<Record<string, string>>(g.text, { header: true, skipEmptyLines: true });
  const cols = parsed.meta.fields ?? [];
  const pick = pickColumns(cols);
  if (!cols.length || !pick.text) return { error: `No review text column found. Name one column: ${pick.textCols.slice(0, 5).join(", ")}.` };
  const dateCol = cols.find((c) => ["date", "created", "created at", "review date", "timestamp", "tanggal"].includes(c.trim().toLowerCase()));
  // Every row: forms append at the bottom, and safeGet already caps the file at 5 MB.
  const rows = parsed.data.map((r) => {
    const body = (r[pick.text!] ?? "").trim(), title = pick.title ? (r[pick.title] ?? "").trim() : "";
    const rating = pick.rating ? parseFloat(r[pick.rating]) : NaN;
    return { text: title && body && !body.startsWith(title) ? `${title}. ${body}` : body || title, rating: Number.isFinite(rating) ? rating : null, createdAt: dateCol ? parseDate(r[dateCol], dayFirst && /^\s*\d{1,2}[./-]\d{1,2}[./-]/.test(r[dateCol] ?? "") ? "dmy" : "auto") : null };
  });
  return { rows };
}

type Src = { id: number; workspace_id: number; type: SourceType; config: Record<string, string>; secret?: string | null; every_minutes: number; fail_count: number };

/** Fetches the reviews of one source, whatever its type. */
export async function fetchSource(s: Pick<Src, "type" | "config" | "secret">, dayFirst = false): Promise<{ rows: Row[] } | { error: string }> {
  if (s.type === "feed_url") return fetchFeedUrl(s.config.url, dayFirst);
  if (!s.secret) return { error: "Credentials are missing. Remove this source and connect it again." };
  let plain: string;
  try { plain = open(s.secret); } catch { return { error: "Stored credentials could not be read. Connect this source again." }; }
  try {
    const r = s.type === "google_business" ? await fetchGoogleReviews(s.config.location, plain)
    : s.type === "appstore_connect" ? await fetchAppleReviews(s.config.appId, JSON.parse(plain) as AppleCreds)
    : s.type === "google_play" ? await fetchPlayReviews(s.config.packageName, JSON.parse(plain) as PlayCreds)
    : s.type === "woocommerce" ? await fetchWooReviews(s.config.storeUrl, JSON.parse(plain) as WooCreds)
    : await fetchTrustpilotReviews(s.config.businessUnitId, plain);
    return r.ok ? { rows: r.rows } : { error: r.error };
  } catch {
    return { error: "The platform did not answer as expected. Try again in a few minutes." };
  }
}

/** A short-lived access token for answering reviews of one source. */
export async function replyToken(type: ReplySource, secret: string | null): Promise<string | null> {
  if (!secret) return null;
  const plain = open(secret);
  if (type === "google_business") return businessAccess(plain);
  if (type === "appstore_connect") return appleToken(JSON.parse(plain) as AppleCreds);
  const t = await playToken(JSON.parse(plain) as PlayCreds);
  return t.ok ? t.access : null;
}

/** Pull one source, store new reviews, then classify what arrived. The scheduler does not wait for the analysis. */
export async function runSource(s: Src, wait = true): Promise<{ added: number; error?: string }> {
  let rows: Row[] = [], error: string | undefined;
  try {
    // A rupiah business writes 05/01 as 5 January.
    const r = await fetchSource(s, (await settingsFor(s.workspace_id)).currency === "IDR");
    if ("error" in r) error = r.error; else rows = r.rows;
  } catch (e) { error = (e as Error).message.slice(0, 160); }

  let added = 0;
  if (!error) added = (await insertRows(s.workspace_id, SOURCE_LABEL[s.type] ?? "csv", rows, true, s.id)).inserted;
  const fails = error ? s.fail_count + 1 : 0;
  await db.execute(sql`UPDATE source_conn SET last_run_at = now(), last_status = ${error ? "error" : "ok"}, last_error = ${error ?? null}, last_new = ${added},
    total_new = total_new + ${added}, fail_count = ${fails}, enabled = ${fails < 5} WHERE id = ${s.id}`);
  if (!error && added > 0) {
    const analysed = classifyNew(s.workspace_id); // never rejects
    if (wait) await analysed;
  }
  return { added, error };
}

/** Claims and runs every source whose time has come (max 5 per tick). Also ends expired Pro trials. */
export async function runDueSources() {
  await db.execute(sql`UPDATE product_plan SET plan = 'trial', pro_until = NULL WHERE pro_until < now() AND paddle_sub_id IS NULL`);
  const due = await db.execute(sql`UPDATE source_conn SET next_run_at = now() + (every_minutes || ' minutes')::interval
    WHERE id IN (SELECT id FROM source_conn WHERE enabled AND next_run_at <= now() ORDER BY next_run_at LIMIT 5 FOR UPDATE SKIP LOCKED)
    RETURNING id, workspace_id, type, config, secret, every_minutes, fail_count`);
  for (const s of due.rows as Src[]) await runSource(s, false);
}
