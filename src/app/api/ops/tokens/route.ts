import { NextResponse } from "next/server";
import { z } from "zod";
import { createToken, revokeToken } from "@/lib/agents";
import { audit } from "@/lib/auth";
import { opsGuard } from "@/lib/ops-guard";

export const runtime = "nodejs";

const Body = z.union([
  z.object({ revoke: z.number().int().positive().max(2147483647) }),
  z.object({ name: z.string().trim().min(2).max(40), role: z.enum(["support", "maintenance", "business"]), days: z.union([z.literal(7), z.literal(30), z.literal(90), z.literal(365)]) }),
]);

export async function POST(req: Request) {
  const g = await opsGuard(req);
  if ("res" in g) return g.res;
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  if ("revoke" in p.data) { await revokeToken(p.data.revoke); await audit(g.user.id, "ops.token_revoked", String(p.data.revoke)); return NextResponse.json({ ok: true }); }
  const token = await createToken(p.data.name, p.data.role, p.data.days);
  await audit(g.user.id, "ops.token_created", `${p.data.name} (${p.data.role})`);
  return NextResponse.json({ ok: true, token });
}
