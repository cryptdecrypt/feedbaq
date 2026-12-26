import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureSchema } from "@/db";
import { midtransReady, refreshOrder, validSignature } from "@/lib/midtrans";

export const runtime = "nodejs";

const Body = z.object({ order_id: z.string().max(60), status_code: z.string().max(10), gross_amount: z.string().max(30), signature_key: z.string().max(200) });

/** Midtrans -> Feedbaq. Public endpoint, authenticated by the signature; the status is then read from Midtrans itself. */
export async function POST(req: Request) {
  if (!midtransReady()) return NextResponse.json({ error: "Off" }, { status: 503 });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success || !validSignature(p.data)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  await ensureSchema();
  const r = await refreshOrder(p.data.order_id);
  return NextResponse.json({ ok: r.ok }, { status: r.code });
}
