import { NextResponse } from "next/server";
import { ensureSchema } from "@/db";
import { guard } from "@/lib/auth";
import { isOps } from "@/lib/ops";

/** For operator actions: a signed-in operator, same origin. */
export async function opsGuard(req: Request) {
  await ensureSchema();
  const g = await guard("viewer", req);
  if ("res" in g) return g;
  return isOps(g.user) ? g : { res: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
}
