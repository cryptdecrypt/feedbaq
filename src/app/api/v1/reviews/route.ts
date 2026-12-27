import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { insertRows, parseDate } from "@/lib/importer";
import { classifyNew } from "@/lib/pipeline";

export const runtime = "nodejs";

// 60 requests per minute per key (in-memory, per process).
const hits = new Map<string, { n: number; reset: number }>();
function limited(k: string) {
  const now = Date.now();
  const e = hits.get(k);
  if (!e || e.reset < now) { hits.set(k, { n: 1, reset: now + 60_000 }); return false; }
  return ++e.n > 60;
}

const body = z.object({
  reviews: z.array(z.object({
    text: z.string().min(1).max(5000),
    rating: z.number().min(1).max(5).optional(),
    date: z.string().max(40).optional(),
  })).min(1).max(500),
});

/** Push reviews from any system: POST with `Authorization: Bearer fq_...`. They are analysed in the background, within the plan limit. */
export async function POST(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!/^fq_[0-9a-f]{48}$/.test(token)) return NextResponse.json({ error: "Missing or invalid API key." }, { status: 401 });
  if (limited(token.slice(0, 20))) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  await ensureSchema();
  const hash = createHash("sha256").update(token).digest("hex");
  const r = await db.execute(sql`UPDATE api_key SET last_used_at = now() WHERE key_hash = ${hash} RETURNING workspace_id`);
  const ws = (r.rows[0] as { workspace_id: number } | undefined)?.workspace_id;
  if (!ws) return NextResponse.json({ error: "Missing or invalid API key." }, { status: 401 });
  const pl = (await db.execute(sql`SELECT plan FROM workspace WHERE id = ${ws}`)).rows[0] as { plan: string } | undefined;
  if (pl?.plan === "suspended") return NextResponse.json({ error: "This workspace is suspended. Choose a plan in Billing to continue." }, { status: 402 });
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Body must be {\"reviews\":[{\"text\":\"...\",\"rating\":1-5,\"date\":\"ISO date\"}]} with 1-500 items." }, { status: 400 });
  const out = await insertRows(ws, "api", p.data.reviews.map((x) => ({ text: x.text, rating: x.rating ?? null, createdAt: parseDate(x.date, "auto") })), true);
  // Analysed in the background, so the caller is not kept waiting.
  if (out.inserted > 0) void classifyNew(ws);
  return NextResponse.json(out);
}
