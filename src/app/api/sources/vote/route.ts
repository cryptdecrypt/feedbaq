import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureSchema } from "@/db";
import { guard } from "@/lib/auth";

export const runtime = "nodejs";
const OK = ["app_store", "google_business", "trustpilot", "google_play", "shopee", "tiktok_shop", "tokopedia", "lazada", "amazon", "shopify", "tripadvisor", "gmail", "google_calendar", "google_drive", "google_docs", "google_sheets", "whatsapp"];

/** Customers vote for the connector they want next. */
export async function POST(req: Request) {
  const g = await guard("viewer", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const p = z.object({ connector: z.string(), on: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!p.success || !OK.includes(p.data.connector)) return NextResponse.json({ error: "Unknown connector" }, { status: 400 });
  const ws = g.user.workspaceId;
  if (p.data.on) await db.execute(sql`INSERT INTO connector_vote (workspace_id, connector) VALUES (${ws}, ${p.data.connector}) ON CONFLICT DO NOTHING`);
  else await db.execute(sql`DELETE FROM connector_vote WHERE workspace_id = ${ws} AND connector = ${p.data.connector}`);
  return NextResponse.json({ ok: true });
}
