import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { audit, guard } from "@/lib/auth";
import { HOSTED } from "@/lib/plans";
import { SCHEDULES, fetchFeedUrl } from "@/lib/sources";

export const runtime = "nodejs";

const maxSources = (plan: string) => (!HOSTED || plan !== "trial" ? 10 : 2);
const allowed = (plan: string, every: number) => !HOSTED || plan !== "trial" || every >= SCHEDULES.daily;

export async function GET() {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  await ensureSchema();
  const ws = g.user.workspaceId;
  const [s, v] = await Promise.all([
    db.execute(sql`SELECT id, type, name, config, every_minutes, enabled, last_run_at, next_run_at, last_status, last_error, last_new, total_new FROM source_conn WHERE workspace_id = ${ws} ORDER BY id`),
    db.execute(sql`SELECT connector FROM connector_vote WHERE workspace_id = ${ws}`),
  ]);
  return NextResponse.json({ sources: s.rows, votes: v.rows.map((x) => (x as { connector: string }).connector), plan: g.user.plan, hosted: HOSTED, max: maxSources(g.user.plan) });
}

const body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("feed_url"), name: z.string().trim().max(60).optional(), url: z.string().trim().max(1000), every: z.enum(["hourly", "daily", "weekly"]) }),
]);

export async function POST(req: Request) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Please check the form." }, { status: 400 });
  const ws = g.user.workspaceId, every = SCHEDULES[p.data.every];
  if (!allowed(g.user.plan, every)) return NextResponse.json({ error: "Hourly sync is part of the paid plans. Pick daily or weekly." }, { status: 402 });
  const n = ((await db.execute(sql`SELECT count(*)::int AS n FROM source_conn WHERE workspace_id = ${ws}`)).rows[0] as { n: number }).n;
  if (n >= maxSources(g.user.plan)) return NextResponse.json({ error: `Your plan allows ${maxSources(g.user.plan)} sources. Upgrade to add more.` }, { status: 402 });

  const t = await fetchFeedUrl(p.data.url);
  if ("error" in t) return NextResponse.json({ error: t.error }, { status: 400 });
  const name = p.data.name || new URL(p.data.url).hostname, config = { url: p.data.url };
  const r = await db.execute(sql`INSERT INTO source_conn (workspace_id, type, name, config, every_minutes) VALUES (${ws}, ${p.data.type}, ${name}, ${JSON.stringify(config)}::jsonb, ${every}) RETURNING id`);
  await audit(g.user.id, "source.created", `${p.data.type}: ${name}`);
  return NextResponse.json({ ok: true, id: (r.rows[0] as { id: number }).id });
}
