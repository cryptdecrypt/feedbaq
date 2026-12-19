import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, getTopics, replaceTopics } from "@/db";
import { PRESETS } from "@/lib/rubric";

export const runtime = "nodejs";

const TopicSchema = z.object({
  key: z.string().regex(/^[a-z0-9_]{1,30}$/, "key: a-z, 0-9, _ (max 30)"),
  label: z.string().trim().min(1, "Every topic needs a name.").max(40, "Topic names are limited to 40 characters."),
  description: z.string().trim().min(3, "Every topic needs a short description.").max(300, "Descriptions are limited to 300 characters."),
});
const Body = z.union([
  z.object({ preset: z.enum(Object.keys(PRESETS) as [string, ...string[]]) }),
  z.object({ topics: z.array(TopicSchema).min(1).max(15) }),
]);

export async function GET() {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  const ws = g.user.workspaceId;
  const presets = Object.entries(PRESETS).map(([id, p]) => ({ id, label: p.label, topics: p.topics.map((t) => t.label) }));
  const topics = await getTopics(ws);
  const rows = (await db.execute(sql`SELECT k AS key, count(*)::int AS n FROM feedback, jsonb_array_elements_text(CASE WHEN jsonb_typeof(topics) = 'array' THEN topics ELSE '[]'::jsonb END) k
    WHERE workspace_id = ${ws} GROUP BY k`)).rows as { key: string; n: number }[];
  const decided = ((await db.execute(sql`SELECT count(*)::int AS n FROM feedback WHERE workspace_id = ${ws} AND status IN ('done','error')`)).rows[0] as { n: number }).n;
  return NextResponse.json({ topics, presets, counts: Object.fromEntries(rows.map((r) => [r.key, r.n])), decided, role: g.user.role });
}

export async function PUT(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  const list = "preset" in parsed.data ? PRESETS[parsed.data.preset].topics : parsed.data.topics;
  if (new Set(list.map((t) => t.key)).size !== list.length) return NextResponse.json({ error: "Two topics have the same name. Give each topic a different name." }, { status: 400 });
  await replaceTopics(g.user.workspaceId, list);
  return NextResponse.json({ ok: true, topics: await getTopics(g.user.workspaceId) });
}
