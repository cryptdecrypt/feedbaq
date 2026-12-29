import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { ensureSchema } from "@/db";
import { classifyPending } from "@/lib/pipeline";

export const runtime = "nodejs";
export const maxDuration = 120;
const BATCH = 25; // per call; the UI calls repeatedly

export async function POST(req: Request) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  try {
    return NextResponse.json(await classifyPending(g.user.workspaceId, g.user.plans.echora, BATCH));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
