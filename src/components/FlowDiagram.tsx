const I = (d: string) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

const STEPS = [
  { t: "Impor", d: "CSV hari ini. Google, webhook, dan email menyusul.", icon: I("M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2") },
  { t: "Redaksi", d: "Email, telepon, kartu, dan token dihapus sebelum teks keluar.", icon: I("M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4") },
  { t: "Klasifikasi", d: "Sentimen, topik, urgensi, risiko churn, perlu dibalas.", icon: I("M4 6h16M4 12h10M4 18h6") },
  { t: "Prioritas", d: "Antrean diurutkan: yang paling mendesak di atas.", icon: I("M7 17V7m0 0l-3 3m3-3l3 3M17 7v10m0 0l3-3m-3 3l-3-3") },
  { t: "Tindak lanjut", d: "Status, penugasan, dan catatan tim.", icon: I("M5 13l4 4L19 7"), soon: true },
];

export function FlowDiagram() {
  return (
    <ol className="grid gap-3 md:grid-cols-5">
      {STEPS.map((s, i) => (
        <li key={s.t} className="relative rounded-2xl border border-line bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft">{s.icon}</span>
            <span className="text-xs font-medium text-muted">0{i + 1}</span>
          </div>
          <h3 className="font-semibold">
            {s.t}
            {s.soon && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 align-middle text-[10px] font-semibold text-amber-800">SEGERA</span>}
          </h3>
          <p className="mt-1 text-sm text-muted">{s.d}</p>
          {i < STEPS.length - 1 && <span className="absolute -right-3 top-1/2 z-10 hidden -translate-y-1/2 text-brand md:block" aria-hidden="true">›</span>}
        </li>
      ))}
    </ol>
  );
}
