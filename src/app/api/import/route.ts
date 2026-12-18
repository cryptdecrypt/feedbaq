import { createHash } from "node:crypto";
import Papa from "papaparse";
import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { db, ensureSchema } from "@/db";
import { feedback } from "@/db/schema";

export const runtime = "nodejs";
const MAX_ROWS = 5000;
const TEXT_COLS = ["text", "review", "content", "body", "comment", "feedback", "message", "review text", "ulasan"];
const RATING_COLS = ["rating", "score", "stars", "star rating"];

export async function POST(req: Request) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "A CSV file is required" }, { status: 400 });
  if (file.size > 5_000_000) return NextResponse.json({ error: "Max 5MB" }, { status: 413 });

  const parsed = Papa.parse<Record<string, string>>(await file.text(), { header: true, skipEmptyLines: true });
  const cols = parsed.meta.fields ?? [];
  const find = (cands: string[]) => cols.find((c) => cands.includes(c.trim().toLowerCase()));
  const textCol = find(TEXT_COLS);
  if (!textCol)
    return NextResponse.json({ error: `kolom teks Not found. Gunakan salah satu: ${TEXT_COLS.join(", ")}` }, { status: 400 });
  const ratingCol = find(RATING_COLS);

  const rows = parsed.data
    .slice(0, MAX_ROWS)
    .map((r) => {
      const text = (r[textCol] ?? "").trim();
      const rating = ratingCol ? parseInt(r[ratingCol], 10) : NaN;
      return {
        workspaceId: g.user.workspaceId,
        text,
        textHash: createHash("sha256").update(text).digest("hex"),
        source: "csv",
        rating: Number.isFinite(rating) ? rating : null,
      };
    })
    .filter((r) => r.text.length > 0);

  let inserted = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const res = await db.insert(feedback).values(rows.slice(i, i + 500)).onConflictDoNothing().returning({ id: feedback.id });
    inserted += res.length;
  }
  return NextResponse.json({ received: rows.length, inserted, duplicates: rows.length - inserted });
}
