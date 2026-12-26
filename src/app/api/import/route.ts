import Papa from "papaparse";
import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { ensureSchema } from "@/db";
import { SOURCES, type Source, detectSource, insertRows, parseDate, pickColumns } from "@/lib/importer";

export const runtime = "nodejs";
const MAX_ROWS = 5000;

export async function POST(req: Request) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  let dateCol: string | undefined;
  if (Number(req.headers.get("content-length")) > 5_200_000) return NextResponse.json({ error: "Max 5MB" }, { status: 413 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "A CSV file is required" }, { status: 400 });
  if (file.size > 5_000_000) return NextResponse.json({ error: "Max 5MB" }, { status: 413 });

  const parsed = Papa.parse<Record<string, string>>(await file.text(), { header: true, skipEmptyLines: true });
  const cols = parsed.meta.fields ?? [];
  let pick = pickColumns(cols);
  const rawMap = form.get("map");
  if (typeof rawMap === "string") {
    try {
      const m = JSON.parse(rawMap) as Record<string, string | undefined>;
      const ok = (k?: string) => (k && cols.includes(k) ? k : undefined);
      pick = { ...pick, text: ok(m.text), title: ok(m.title), rating: ok(m.rating) };
      dateCol = ok(m.date);
    } catch { return NextResponse.json({ error: "Invalid column mapping" }, { status: 400 }); }
  }
  const dateFmt = String(form.get("dateFormat") ?? "auto");
  if (!pick.text)
    return NextResponse.json({ error: `Text column not found. Use one of: ${pick.textCols.join(", ")}` }, { status: 400 });

  const chosen = String(form.get("source") ?? "auto");
  const source: Source = (SOURCES as readonly string[]).includes(chosen) ? (chosen as Source) : detectSource(cols);

  const rows = parsed.data.slice(0, MAX_ROWS).map((r) => {
    const body = (r[pick.text!] ?? "").trim();
    const title = pick.title ? (r[pick.title] ?? "").trim() : "";
    const rating = pick.rating ? parseFloat(r[pick.rating]) : NaN;
    const text = title && body && !body.startsWith(title) ? `${title}. ${body}` : body || title;
    return { text, rating: Number.isFinite(rating) ? rating : null, createdAt: dateCol ? parseDate(r[dateCol], dateFmt) : null };
  });
  const out = await insertRows(g.user.workspaceId, source, rows);
  return NextResponse.json({ ...out, source });
}
