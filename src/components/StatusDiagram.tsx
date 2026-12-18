const S = [
  { t: "Baru", c: "bg-slate-100 text-slate-700" },
  { t: "Ditinjau", c: "bg-brand-soft text-brand" },
  { t: "Dibalas", c: "bg-amber-100 text-amber-800" },
  { t: "Selesai", c: "bg-green-100 text-green-800" },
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
        {["Penugasan ke anggota tim", "Catatan internal dan tag", "Peran: admin, editor, viewer", "Log audit setiap perubahan", "Aturan otomatis, mis. notifikasi Slack", "Ekspor data kapan saja"].map((x) => (
          <div key={x} className="flex items-center gap-2"><span className="text-brand">✓</span>{x}</div>
        ))}
      </div>
    </div>
  );
}
