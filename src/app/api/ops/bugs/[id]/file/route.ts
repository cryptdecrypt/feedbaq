import { bugFile } from "@/lib/bugs";
import { opsUser } from "@/lib/ops";

export const runtime = "nodejs";

/** Screenshot of a bug report: operators only, served as an isolated document. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await opsUser())) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const f = /^\d{1,9}$/.test(id) ? await bugFile(Number(id)) : undefined;
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(f.file), {
    headers: { "Content-Type": f.mime, "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
  });
}
