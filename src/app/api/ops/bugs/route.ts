import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/auth";
import { decideBug } from "@/lib/bugs";
import { isOps } from "@/lib/ops";
import { SEVERITIES } from "@/lib/rewards";

export const runtime = "nodejs";

const Body = z.object({ id: z.number().int().positive().max(2147483647), status: z.enum(["in_progress", "valid", "rejected", "duplicate"]), severity: z.enum(SEVERITIES).nullable().default(null), note: z.string().trim().max(600).default("") });

export async function POST(req: Request) {
  const g = await guard("viewer", req);
  if ("res" in g) return g.res;
  if (!isOps(g.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const { id, status, severity, note } = p.data;
  if (status === "rejected" && note.length < 5) return NextResponse.json({ error: "Write the reason (at least 5 characters); the reporter will read it." }, { status: 400 });
  const r = await decideBug(id, status, severity, note);
  return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.error }, { status: 409 });
}
