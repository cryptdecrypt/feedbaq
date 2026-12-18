import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { z } from "zod";
import { getTopics, replaceTopics } from "@/db";
import { PRESETS } from "@/lib/rubric";

export const runtime = "nodejs";

const TopicSchema = z.object({
  key: z.string().regex(/^[a-z0-9_]{1,30}$/, "key: a-z, 0-9, _ (max 30)"),
  label: z.string().trim().min(1).max(40),
  description: z.string().trim().min(3).max(300),
});
const Body = z.union([
  z.object({ preset: z.enum(Object.keys(PRESETS) as [string, ...string[]]) }),
  z.object({ topics: z.array(TopicSchema).min(1).max(15) }),
]);

export async function GET() {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  const presets = Object.entries(PRESETS).map(([id, p]) => ({ id, label: p.label }));
  return NextResponse.json({ topics: await getTopics(g.user.workspaceId), presets });
}

export async function PUT(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  const list = "preset" in parsed.data ? PRESETS[parsed.data.preset].topics : parsed.data.topics;
  if (new Set(list.map((t) => t.key)).size !== list.length) return NextResponse.json({ error: "Topic keys must be unique" }, { status: 400 });
  await replaceTopics(g.user.workspaceId, list);
  return NextResponse.json({ ok: true, topics: await getTopics(g.user.workspaceId) });
}
