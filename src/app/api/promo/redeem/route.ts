import { NextResponse } from "next/server";
import { z } from "zod";
import { audit, guard, rateLimited } from "@/lib/auth";
import { ensureSchema } from "@/db";
import { HOSTED } from "@/lib/plans";
import { getBonus, redeemPromo } from "@/lib/promo";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const g = await guard("admin", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  if (!HOSTED) return NextResponse.json({ error: "Promo codes apply to the hosted service only" }, { status: 400 });
  if (rateLimited(`promo|${g.user.workspaceId}`)) return NextResponse.json({ error: "Too many attempts, try again later" }, { status: 429 });
  const p = z.object({ code: z.string().trim().min(1).max(40) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Enter a code" }, { status: 400 });
  const r = await redeemPromo(g.user.workspaceId, p.data.code);
  if (!r.ok) return NextResponse.json({ error: "This code is invalid, expired, used up or already redeemed" }, { status: 400 });
  await audit(g.user.id, "promo.redeemed", `${p.data.code.toUpperCase()} +${r.bonus}${r.proDays ? ` pro ${r.proDays}d` : ""}`);
  return NextResponse.json({ ok: true, bonus: r.bonus, proDays: r.proDays, balance: await getBonus(g.user.workspaceId) });
}
