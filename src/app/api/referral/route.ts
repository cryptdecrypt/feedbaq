import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { ensureSchema } from "@/db";
import { getBonus, referralCodeFor, referralStats } from "@/lib/promo";
import { paidReferralStats } from "@/lib/referral-paid";

export const runtime = "nodejs";

export async function GET() {
  const g = await guard("admin");
  if ("res" in g) return g.res;
  await ensureSchema();
  const ws = g.user.workspaceId;
  return NextResponse.json({ code: await referralCodeFor(ws), balance: await getBonus(ws), ...(await referralStats(ws)), paid: await paidReferralStats(ws) });
}
