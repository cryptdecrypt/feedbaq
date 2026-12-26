import { NextResponse } from "next/server";
import { ensureSchema } from "@/db";
import { audit, guard, rateLimited } from "@/lib/auth";
import { createBug, notifyBug, sniffImage } from "@/lib/bugs";
import { HOSTED } from "@/lib/plans";
import { BUG, isCategory } from "@/lib/rewards";

export const runtime = "nodejs";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
/** Plain text: control and direction-override characters removed, trimmed, length capped. */
const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, max) : "");
const line = (v: FormDataEntryValue | null, max: number) => text(v, max * 2).replace(/\s+/g, " ").slice(0, max);

export async function POST(req: Request) {
  const g = await guard("viewer", req);
  if ("res" in g) return g.res;
  if (!HOSTED) return bad("Bug reports are for the hosted service only.", 404);
  if (rateLimited(`bug|${g.user.id}`)) return bad("Too many attempts, try again later.", 429);
  const size = Number(req.headers.get("content-length"));
  if (!size) return bad("Unknown upload size.", 411);
  if (size > BUG.maxFileBytes + 200_000) return bad("The screenshot can be at most 4 MB.", 413);
  const f = await req.formData().catch(() => null);
  if (!f) return bad("Could not read the form.");

  const category = line(f.get("category"), 20);
  if (!isCategory(category)) return bad("Choose a category.");
  const b = {
    title: line(f.get("title"), 120), page: line(f.get("page"), 300), steps: text(f.get("steps"), 4000), expected: text(f.get("expected"), 1500),
    actual: text(f.get("actual"), 1500), impact: text(f.get("impact"), 1500), device: line(f.get("device"), 300),
  };
  if (b.title.length < 8) return bad("Write a short, clear title (at least 8 characters).");
  if (!b.page) return bad("Tell us which page the bug is on.");
  if (b.steps.length < 20) return bad("Describe the steps to repeat the bug (at least 20 characters).");
  if (b.expected.length < 5 || b.actual.length < 5) return bad("Fill in what should happen and what happens instead.");
  if (f.get("agree") !== "yes") return bad("Accept the reporting rules first.");

  let file: Buffer | null = null, mime: string | null = null;
  const x = f.get("file");
  if (x instanceof File && x.size > 0) {
    if (x.size > BUG.maxFileBytes) return bad("The screenshot can be at most 4 MB.", 413);
    file = Buffer.from(await x.arrayBuffer());
    mime = sniffImage(file);
    if (!mime) return bad("The screenshot must be a PNG or JPG image.");
  }

  await ensureSchema();
  const id = await createBug(g.user.workspaceId, g.user.id, { category, ...b, file, mime });
  if (!id) return bad(`Your workspace reached the limit of ${BUG.perDay} reports in 24 hours. Please continue tomorrow.`, 429);
  await audit(g.user.id, "bug.reported", `#${id}`);
  void notifyBug(id, category, b.title).catch(() => {}); // a slow or failed message must not hold up the report
  return NextResponse.json({ ok: true, id });
}
