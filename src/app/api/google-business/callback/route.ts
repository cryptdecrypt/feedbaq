import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/db";
import { audit, guard } from "@/lib/auth";
import { businessAccess, businessEnabled, businessLocations, businessRefreshToken } from "@/lib/google-business";
import { baseUrl } from "@/lib/mail";
import { isFree } from "@/lib/plan-limits";
import { HOSTED } from "@/lib/plans";
import { seal } from "@/lib/secrets";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const done = (result: string) => {
    const res = NextResponse.redirect(new URL(`/sources?google=${result}`, baseUrl(req)));
    res.cookies.set("rp_gbp", "", { path: "/api/google-business", maxAge: 0 });
    return res;
  };
  const g = await guard("admin");
  if ("res" in g || !businessEnabled()) return done("failed");
  const sp = new URL(req.url).searchParams;
  const raw = req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith("rp_gbp="))?.slice(7);
  let saved: { state: string; verifier: string; ws: number } | null = null;
  try { saved = raw ? JSON.parse(decodeURIComponent(raw)) : null; } catch { saved = null; }
  const code = sp.get("code");
  if (sp.get("error") || !code || !saved || sp.get("state") !== saved.state || saved.ws !== g.user.workspaceId) return done("failed");
  const refresh = await businessRefreshToken(baseUrl(req), code, saved.verifier).catch(() => null);
  if (!refresh) return done("denied");
  const token = await businessAccess(refresh);
  const shops = token ? await businessLocations(token).catch(() => []) : [];
  if (!shops.length) return done("noshop");
  await ensureSchema();
  const ws = g.user.workspaceId, max = !HOSTED || !isFree(g.user.plans.echora) ? 10 : 1;
  let n = ((await db.execute(sql`SELECT count(*)::int AS n FROM source_conn WHERE workspace_id = ${ws}`)).rows[0] as { n: number }).n;
  for (const shop of shops) {
    // Signing in again renews the key of a shop that is already connected.
    const had = await db.execute(sql`UPDATE source_conn SET secret = ${seal(refresh)}, enabled = true, fail_count = 0, next_run_at = now()
      WHERE workspace_id = ${ws} AND type = 'google_business' AND config->>'location' = ${shop.location} RETURNING id`);
    if (had.rows.length || n >= max) continue;
    await db.execute(sql`INSERT INTO source_conn (workspace_id, type, name, config, secret, every_minutes) VALUES (${ws}, 'google_business', ${shop.title.slice(0, 60)}, ${JSON.stringify({ location: shop.location })}::jsonb, ${seal(refresh)}, 1440)`);
    await audit(g.user.id, "source.created", `google_business: ${shop.title}`);
    n++;
  }
  return done("connected");
}
