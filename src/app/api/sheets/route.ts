import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/db";
import { audit, guard, rateLimited } from "@/lib/auth";
import { settingsFor } from "@/lib/biz";
import { REVIEW_HEAD, SALES_HEAD, reviewRows, salesRows } from "@/lib/exports";
import { HOSTED } from "@/lib/plans";
import { open } from "@/lib/secrets";
import { revokeGoogle, sheetsEnabled, writeSheet } from "@/lib/sheets";

export const runtime = "nodejs";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
type Saved = { token: string; spreadsheet_id: string | null; last_export: string | null };
const saved = async (ws: number) => (await db.execute(sql`SELECT token, spreadsheet_id, last_export FROM google_sheet WHERE workspace_id = ${ws}`)).rows[0] as Saved | undefined;

export async function GET() {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const s = await saved(g.user.workspaceId);
  return NextResponse.json({ available: sheetsEnabled(), connected: !!s, url: s?.spreadsheet_id ? `https://docs.google.com/spreadsheets/d/${s.spreadsheet_id}` : null, lastExport: s?.last_export ?? null, sales: !(HOSTED && g.user.plans.kasora === "trial") });
}

/** Export now: reviews always, sales on the plans that may download them. */
export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  if (!sheetsEnabled()) return fail("Google Sheets is not available yet.");
  const ws = g.user.workspaceId;
  const s = await saved(ws);
  if (!s) return fail("Connect Google Sheets first.");
  if (rateLimited(`sheets:${ws}`)) return fail("Too many exports. Wait ten minutes.", 429);
  const settings = await settingsFor(ws);
  const tabs = [{ title: "Reviews", rows: [REVIEW_HEAD, ...(await reviewRows(ws))] }];
  if (!(HOSTED && g.user.plans.kasora === "trial")) tabs.push({ title: "Sales", rows: [SALES_HEAD, ...(await salesRows(ws, settings.timezone))] });
  const r = await writeSheet(open(s.token), s.spreadsheet_id, `Feedbaq - ${settings.business_name}`, tabs).catch(() => ({ ok: false as const, error: "Google did not answer. Try again in a few minutes.", reconnect: false }));
  if (!r.ok) return fail(r.error, 502);
  await db.execute(sql`UPDATE google_sheet SET spreadsheet_id = ${r.id}, last_export = now() WHERE workspace_id = ${ws}`);
  await audit(g.user.id, "sheets.exported", tabs.map((t) => `${t.title}: ${t.rows.length - 1}`).join(", "));
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const s = await saved(g.user.workspaceId);
  if (s) { try { await revokeGoogle(open(s.token)); } catch { /* an unreadable token is removed all the same */ } }
  await db.execute(sql`DELETE FROM google_sheet WHERE workspace_id = ${g.user.workspaceId}`);
  await audit(g.user.id, "sheets.disconnected");
  return NextResponse.json({ ok: true });
}
