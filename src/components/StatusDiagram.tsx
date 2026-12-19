const S = [
  { t: "New", c: "bg-slate-200 text-slate-700" },
  { t: "In review", c: "bg-blue-100 text-blue-800" },
  { t: "Replied", c: "bg-amber-100 text-amber-800" },
  { t: "Resolved", c: "bg-emerald-100 text-emerald-800" },
];
const ITEMS: Array<[string, boolean]> = [
  ["Assign reviews to teammates", false], ["Internal notes on every review", false], ["Roles: admin, editor, viewer", false],
  ["Audit log of every change", false], ["Rules and Slack alerts", false], ["Data export", false],
];

export function StatusDiagram() {
  return (
    <div className="border-l-2 border-foreground pl-6">
      <div className="flex flex-wrap items-center gap-2">
        {S.map((s, i) => (
          <span key={s.t} className="flex items-center gap-2">
            <span className={`rounded-md px-3 py-1 text-sm font-semibold ${s.c}`}>{s.t}</span>
            {i < S.length - 1 && <span className="text-muted" aria-hidden="true">→</span>}
          </span>
        ))}
      </div>
      <ul className="mt-5 grid gap-x-6 gap-y-2 text-[15px] text-muted sm:grid-cols-2">
        {ITEMS.map(([x, planned]) => (
          <li key={x} className="flex items-center gap-2">
            <span className={planned ? "text-muted" : "text-emerald-700"} aria-hidden="true">{planned ? "○" : "✓"}</span>{x}
            {planned && <span className="text-xs text-muted">(planned)</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
