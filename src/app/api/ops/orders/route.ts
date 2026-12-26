import { NextResponse } from "next/server";
import { z } from "zod";
import { audit, guard } from "@/lib/auth";
import { refreshOrder } from "@/lib/midtrans";
import { isOps } from "@/lib/ops";

export const runtime = "nodejs";

/** Reads one order again from Midtrans and applies it, for example after the cause of a hold is solved. It cannot mark an unpaid order as paid. */
export async function POST(req: Request) {
  const g = await guard("viewer", req);
  if ("res" in g) return g.res;
  if (!isOps(g.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const p = z.object({ id: z.string().regex(/^FB-[\w-]{10,40}$/) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const r = await refreshOrder(p.data.id);
  await audit(g.user.id, "ops.order_checked", p.data.id, { code: r.code });
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r.code === 502 ? "Midtrans has no payment for this order yet, or did not answer." : "Could not check this order." }, { status: 409 });
}
