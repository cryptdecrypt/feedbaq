const S = [
  { t: "New", c: "bg-slate-100 text-slate-700" },
  { t: "In review", c: "bg-brand-soft text-brand" },
  { t: "Replied", c: "bg-amber-100 text-amber-800" },
  { t: "Resolved", c: "bg-green-100 text-green-800" },
];
const ITEMS: Array<[string, boolean]> = [
  ["Assign reviews to teammates", false], ["Internal notes on every review", false], ["Roles: admin, editor, viewer", false],
  ["Audit log of every change", false], ["Rules and Slack alerts", true], ["Data export", true],
];

export function StatusDiagram() {
  return (
    <div className="rounded-2xl border border-line bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        {S.map((s, i) => (
          <span key={s.t} className="flex items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-sm font-medium ${s.c}`}>{s.t}</span>
            {i < S.length - 1 && <span className="text-muted" aria-hidden="true">→</span>}
          </span>
        ))}
      </div>
      <div className="mt-5 grid gap-2 text-sm text-muted sm:grid-cols-2">
        {ITEMS.map(([x, soon]) => (
          <div key={x} className="flex items-center gap-2">
            <span className="text-brand">{soon ? "○" : "✓"}</span>{x}
            {soon && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">SOON</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
