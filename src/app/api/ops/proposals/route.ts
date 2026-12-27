import { NextResponse } from "next/server";
import { z } from "zod";
import { decide } from "@/lib/agents";
import { audit } from "@/lib/auth";
import { opsGuard } from "@/lib/ops-guard";

export const runtime = "nodejs";

/** Records the owner's decision. Nothing is sent or changed by approving: the agent reads the decision and you carry it out. */
export async function POST(req: Request) {
  const g = await opsGuard(req);
  if ("res" in g) return g.res;
  const p = z.object({ id: z.number().int().positive().max(2147483647), status: z.enum(["approved", "rejected"]) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  await decide(p.data.id, p.data.status);
  await audit(g.user.id, `ops.proposal_${p.data.status}`, String(p.data.id));
  return NextResponse.json({ ok: true });
}
