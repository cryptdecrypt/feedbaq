import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/db";
import { audit, guard } from "@/lib/auth";
import { baseUrl } from "@/lib/mail";
import { seal } from "@/lib/secrets";
import { exchangeCode, sheetsEnabled } from "@/lib/sheets";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const done = (result: string) => {
    const res = NextResponse.redirect(new URL(`/integrations?sheets=${result}#sheets`, baseUrl(req)));
    res.cookies.set("rp_sheets", "", { path: "/api/sheets", maxAge: 0 });
    return res;
  };
  const g = await guard("admin");
  if ("res" in g) return done("failed");
  if (!sheetsEnabled()) return done("failed");
  const sp = new URL(req.url).searchParams;
  const raw = req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith("rp_sheets="))?.slice(10);
  let saved: { state: string; verifier: string; ws: number } | null = null;
  try { saved = raw ? JSON.parse(decodeURIComponent(raw)) : null; } catch { saved = null; }
  const code = sp.get("code");
  if (sp.get("error") || !code || !saved || sp.get("state") !== saved.state || saved.ws !== g.user.workspaceId) return done("failed");
  const refresh = await exchangeCode(baseUrl(req), code, saved.verifier).catch(() => null);
  if (!refresh) return done("denied");
  await ensureSchema();
  await db.execute(sql`INSERT INTO google_sheet (workspace_id, token) VALUES (${g.user.workspaceId}, ${seal(refresh)})
    ON CONFLICT (workspace_id) DO UPDATE SET token = excluded.token`);
  await audit(g.user.id, "sheets.connected");
  return done("connected");
}
