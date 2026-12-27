import { sql } from "drizzle-orm";
import { db } from "@/db";
import { guard } from "@/lib/auth";
import { ensureBiz } from "@/lib/biz";

export const runtime = "nodejs";

/** One product photo, only for the workspace that owns the item. The version in the address makes it safe to cache. */
export async function GET(req: Request) {
  const g = await guard("viewer", undefined, ["cashier"]);
  if ("res" in g) return g.res;
  await ensureBiz();
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 404 });
  const row = (await db.execute(sql`SELECT p.data FROM biz_item_photo p JOIN biz_item i ON i.id = p.item_id WHERE p.item_id = ${id} AND i.workspace_id = ${g.user.workspaceId}`)).rows[0] as { data: Buffer } | undefined;
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.data), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
