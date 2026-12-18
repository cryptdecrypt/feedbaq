// Mockup HTML/CSS dari dasbor sungguhan. Data contoh, bukan data pelanggan.
const TOPICS = [
  { t: "Antrean & jadwal", n: 6, s: 1.2, bad: true },
  { t: "Kebersihan", n: 6, s: 2.6 },
  { t: "Staf & sikap", n: 29, s: 2.7 },
  { t: "Harga & promo", n: 21, s: 2.8 },
];
const ROWS = [
  { u: 3.4, cat: "Kebersihan", s: 0.8, text: "Ruangan berbau dan peralatan tampak kotor. Penanganannya asal-asalan.", r: true },
  { u: 3.2, cat: "Antrean & jadwal", s: 0.0, text: "Jadwal dibatalkan sepihak, dikabari 5 menit sebelumnya.", r: true },
  { u: 3.0, cat: "Antrean & jadwal", s: 0.7, text: "Sudah booking jam 9, baru dilayani jam 10.30 tanpa kabar.", r: true },
  { u: 0.1, cat: "praise", s: 3.9, text: "Terapisnya ramah dan tempatnya nyaman. Pasti balik lagi.", r: false },
];
const tone = (s: number) => (s < 1.5 ? "text-red-700" : s < 2.5 ? "text-amber-700" : "text-green-700");

export function DashboardMockup() {
  return (
    <div className="relative">
      <span className="note left-4 -top-3 hidden md:block">sentimen per topik</span>
      <span className="note right-6 top-[168px] hidden md:block">diurutkan menurut urgensi</span>
      <span className="note -bottom-3 left-10 hidden md:block">perlu dibalas oleh tim</span>
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
        <div className="flex items-center gap-1.5 border-b border-line bg-slate-50 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-green-300" />
          <span className="ml-3 text-xs text-muted">ReviewPilot · Inbox</span>
        </div>
        <div className="grid grid-cols-2 gap-2 p-4 md:grid-cols-4">
          {TOPICS.map((x) => (
            <div key={x.t} className={`rounded-xl border p-3 ${x.bad ? "border-red-200 bg-red-50" : "border-line"}`}>
              <div className="text-xs text-muted">{x.t}</div>
              <div className="text-xl font-semibold">{x.n}</div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${x.s < 1.5 ? "bg-red-500" : x.s < 2.5 ? "bg-amber-500" : "bg-green-500"}`} style={{ width: `${(x.s / 4) * 100}%` }} />
              </div>
              <div className={`mt-1 text-[11px] ${tone(x.s)}`}>sentimen {x.s}</div>
            </div>
          ))}
        </div>
        <table className="w-full text-left text-xs">
          <thead><tr className="border-y border-line text-muted"><th className="px-4 py-2">Urgensi</th><th className="px-2">Kategori</th><th className="px-2">Sentimen</th><th className="px-2">Balas?</th><th className="hidden px-2 sm:table-cell">Teks</th></tr></thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.text} className="border-b border-line last:border-0">
                <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 font-semibold ${r.u >= 3 ? "bg-red-100 text-red-800" : "bg-slate-100 text-slate-600"}`}>{r.u.toFixed(1)}</span></td>
                <td className="px-2">{r.cat === "praise" ? "Pujian" : r.cat}</td>
                <td className={`px-2 ${tone(r.s)}`}>{r.s.toFixed(1)}</td>
                <td className="px-2">{r.r ? "ya" : ""}</td>
                <td className="hidden max-w-[240px] truncate px-2 pr-4 text-muted sm:table-cell">{r.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
