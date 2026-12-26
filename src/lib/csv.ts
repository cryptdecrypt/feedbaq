/** One CSV cell. A leading = + - @ is prefixed so a spreadsheet never runs it as a formula. */
export function csvCell(v: unknown) {
  let s = v == null ? "" : String(v).replace(/\r?\n/g, " ");
  if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
export const csvResponse = (name: string, head: string[], rows: unknown[][]) =>
  new Response("\uFEFF" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
