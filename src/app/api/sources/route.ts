import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { audit, guard } from "@/lib/auth";
import { isFree } from "@/lib/plan-limits";
import { HOSTED } from "@/lib/plans";
import { SCHEDULES, fetchSource } from "@/lib/sources";
import { connectorAccess } from "@/lib/connectors";
import { seal, secretsConfigured } from "@/lib/secrets";

export const runtime = "nodejs";

const maxSources = (plan: string) => (!HOSTED || !isFree(plan) ? 10 : 1);
const allowed = (plan: string, every: number) => !HOSTED || !isFree(plan) || every >= SCHEDULES.daily;

export async function GET() {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  await ensureSchema();
  const ws = g.user.workspaceId;
  const [s, v] = await Promise.all([
    db.execute(sql`SELECT id, type, name, config, every_minutes, enabled, last_run_at, next_run_at, last_status, last_error, last_new, total_new FROM source_conn WHERE workspace_id = ${ws} ORDER BY id`),
    db.execute(sql`SELECT connector FROM connector_vote WHERE workspace_id = ${ws}`),
  ]);
  return NextResponse.json({ sources: s.rows, votes: v.rows.map((x) => (x as { connector: string }).connector), plan: g.user.plans.echora, hosted: HOSTED, connectors: secretsConfigured() ? (() => { const a = connectorAccess(g.user.email); return [...a.live, ...a.beta]; })() : [], max: maxSources(g.user.plans.echora) });
}

const every = z.enum(["hourly", "daily", "weekly"]), nm = z.string().trim().max(60).optional();
const body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("feed_url"), name: nm, url: z.string().trim().max(1000), every }),
  z.object({ type: z.literal("appstore_connect"), name: nm, appId: z.string().trim().regex(/^\d{5,15}$/), issuerId: z.string().trim().regex(/^[0-9a-fA-F-]{36}$/), keyId: z.string().trim().regex(/^[A-Z0-9]{10}$/), privateKey: z.string().trim().max(4000), every }),
  z.object({ type: z.literal("google_play"), name: nm, packageName: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/), serviceAccount: z.string().trim().max(10000), every }),
  z.object({ type: z.literal("trustpilot"), name: nm, businessUnitId: z.string().trim().regex(/^[0-9a-f]{24}$/i), apiKey: z.string().trim().regex(/^[A-Za-z0-9]{20,64}$/), every }),
  z.object({ type: z.literal("woocommerce"), name: nm, storeUrl: z.string().trim().max(300), consumerKey: z.string().trim().regex(/^ck_[0-9a-f]{40}$/), consumerSecret: z.string().trim().regex(/^cs_[0-9a-f]{40}$/), every }),
]);

export async function POST(req: Request) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Please check the form." }, { status: 400 });
  const ws = g.user.workspaceId, every = SCHEDULES[p.data.every];
  if (!allowed(g.user.plans.echora, every)) return NextResponse.json({ error: "Hourly sync is part of the paid plans. Pick daily or weekly." }, { status: 402 });
  const n = ((await db.execute(sql`SELECT count(*)::int AS n FROM source_conn WHERE workspace_id = ${ws}`)).rows[0] as { n: number }).n;
  if (n >= maxSources(g.user.plans.echora)) return NextResponse.json({ error: `Your plan allows ${maxSources(g.user.plans.echora)} source(s). Upgrade to add more.` }, { status: 402 });

  const d = p.data;
  let name: string, config: Record<string, string>, secret: string | null = null;
  if (d.type !== "feed_url") {
    if (!secretsConfigured() || ![...connectorAccess(g.user.email).live, ...connectorAccess(g.user.email).beta].includes(d.type)) return NextResponse.json({ error: "This connector is not available yet." }, { status: 400 });
  }
  if (d.type === "feed_url" && !URL.canParse(d.url)) return NextResponse.json({ error: "Paste the full link, starting with https://" }, { status: 400 });
  if (d.type === "feed_url") { name = d.name || new URL(d.url).hostname; config = { url: d.url }; }
  else if (d.type === "appstore_connect") { name = d.name || `App Store ${d.appId}`; config = { appId: d.appId, issuerId: d.issuerId, keyId: d.keyId }; secret = JSON.stringify({ issuerId: d.issuerId, keyId: d.keyId, privateKey: d.privateKey }); }
  else if (d.type === "google_play") {
    let sa: { client_email?: string; private_key?: string };
    try { sa = JSON.parse(d.serviceAccount); } catch { return NextResponse.json({ error: "The service account file is not valid JSON." }, { status: 400 }); }
    if (!sa.client_email || !sa.private_key) return NextResponse.json({ error: "The service account file needs client_email and private_key." }, { status: 400 });
    name = d.name || `Google Play ${d.packageName}`; config = { packageName: d.packageName, serviceAccount: sa.client_email }; secret = JSON.stringify({ client_email: sa.client_email, private_key: sa.private_key });
  } else if (d.type === "woocommerce") {
    if (!URL.canParse(d.storeUrl) || !d.storeUrl.startsWith("https://")) return NextResponse.json({ error: "Paste your store address, starting with https://" }, { status: 400 });
    const u = new URL(d.storeUrl);
    name = d.name || `WooCommerce ${u.hostname}`; config = { storeUrl: u.origin + u.pathname.replace(/\/+$/, "") }; secret = JSON.stringify({ key: d.consumerKey, secret: d.consumerSecret });
  } else { name = d.name || "Trustpilot"; config = { businessUnitId: d.businessUnitId }; secret = d.apiKey; }
  // Validate by pulling once before saving, so a wrong key fails now instead of silently later.
  const t = await fetchSource({ type: d.type, config, secret: secret ? seal(secret) : null });
  if ("error" in t) return NextResponse.json({ error: t.error }, { status: 400 });
  const r = await db.execute(sql`INSERT INTO source_conn (workspace_id, type, name, config, secret, every_minutes) VALUES (${ws}, ${d.type}, ${name}, ${JSON.stringify(config)}::jsonb, ${secret ? seal(secret) : null}, ${SCHEDULES[d.every]}) RETURNING id`);
  await audit(g.user.id, "source.created", `${d.type}: ${name}`);
  return NextResponse.json({ ok: true, id: (r.rows[0] as { id: number }).id });
}
