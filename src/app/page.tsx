import Link from "next/link";
import { DashboardMockup } from "@/components/DashboardMockup";
import { FlowDiagram } from "@/components/FlowDiagram";
import { Logo } from "@/components/Logo";
import { StatusDiagram } from "@/components/StatusDiagram";

const btn = "inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition";
const primary = `${btn} bg-brand text-white shadow-sm hover:bg-brand-dark`;
const secondary = `${btn} border border-line bg-white hover:border-brand hover:text-brand`;

const FAQ = [
  ["Seberapa akurat klasifikasinya?", "Kami menguji pada 45 review Bahasa Indonesia berlabel manual: sentimen memisahkan keluhan dan pujian dengan benar pada semua contoh. Sampelnya masih kecil, jadi anggap ini arah, bukan jaminan. Hasil per topik sebaiknya Anda cek di data Anda sendiri."],
  ["Ke mana data review saya dikirim?", "Teks review dibersihkan dari email, URL, nomor telepon, kartu, dan token, lalu dikirim ke penyedia klasifikasi (Jev, di Amerika Serikat). Redaksi mengurangi data pribadi tetapi tidak menjamin anonimisasi sempurna. Kebijakan retensi penyedia belum jelas, jadi hindari mengirim review yang memuat data sensitif."],
  ["Apakah review negatif disembunyikan?", "Tidak. ReviewPilot tidak mengatur ke mana pelanggan menulis review dan tidak menahan bintang rendah dari platform publik. Semua review dianalisis apa adanya."],
  ["Bisa di-self-host?", "Bisa. Satu Docker Compose berisi aplikasi dan database. Anda membawa API key penyedia klasifikasi sendiri, sehingga tidak ada biaya langganan dari kami."],
  ["Bahasa apa yang didukung?", "Dirancang untuk Bahasa Indonesia dan Inggris, termasuk bahasa gaul dan singkatan. Bahasa lain belum kami uji."],
];

export default function Landing() {
  return (
    <>
      <div className="sticky top-3 z-50 px-4">
        <nav className="mx-auto flex max-w-5xl items-center justify-between rounded-full border border-line bg-white/80 px-5 py-2.5 shadow-sm backdrop-blur">
          <Logo />
          <div className="hidden gap-6 text-sm text-muted md:flex">
            <a href="#cara" className="hover:text-foreground">Cara kerja</a>
            <a href="#topik" className="hover:text-foreground">Topik</a>
            <a href="#tata-kelola" className="hover:text-foreground">Tata kelola</a>
            <a href="#harga" className="hover:text-foreground">Harga</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
          </div>
          <Link href="/inbox" className={`${btn} bg-brand px-4 py-1.5 text-white hover:bg-brand-dark`}>Coba demo</Link>
        </nav>
      </div>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-16 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <span className="inline-block rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">Analisis review per topik · Self-host gratis</span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl">
              Ubah ribuan review menjadi daftar tugas yang jelas.
            </h1>
            <p className="mt-5 max-w-lg text-lg text-muted">
              ReviewPilot membaca setiap review, menilai sentimen dan urgensi per topik, lalu mengurutkan yang perlu ditangani lebih dulu.
              Semua review dianalisis, tidak ada yang disembunyikan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/inbox" className={primary}>Coba demo</Link>
              <a href="#cara" className={secondary}>Lihat cara kerja</a>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              <li>✓ Tanpa kartu kredit</li><li>✓ Impor CSV dalam menit</li><li>✓ Bawa API key sendiri</li>
            </ul>
          </div>
          <DashboardMockup />
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-6 px-6 py-8 text-sm md:grid-cols-3">
            {[
              ["Tanpa review gating", "Kami tidak menahan bintang rendah dari platform publik. Tata kelola yang patuh aturan."],
              ["PII diredaksi", "Email, telepon, kartu, dan token dihapus otomatis sebelum teks dianalisis."],
              ["Topik sesuai bisnis Anda", "Bukan kategori generik. Atur sendiri aspek yang ingin dipantau."],
            ].map(([t, d]) => (
              <div key={t}><div className="font-semibold">{t}</div><div className="mt-1 text-muted">{d}</div></div>
            ))}
          </div>
        </section>

        <section id="cara" className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-3xl font-semibold tracking-tight">Dari tumpukan review ke prioritas, dalam lima langkah</h2>
          <p className="mt-2 max-w-2xl text-muted">Satu alur, tanpa konfigurasi rumit. Langkah terakhir sedang kami bangun.</p>
          <div className="mt-8"><FlowDiagram /></div>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-20">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ["Pahami", "Sentimen per topik menunjukkan di mana pelanggan puas dan di mana mereka kecewa. Contoh: antrean dan jadwal bersentimen 1,2 sementara topik lain 2,6–2,9."],
              ["Prioritaskan", "Urgensi, risiko churn, dan penanda 'perlu dibalas' mengurutkan antrean. Keluhan serius selalu di atas pujian."],
              ["Tindak lanjuti", "Status, penugasan, dan catatan internal agar tidak ada keluhan yang terlewat. Sedang dibangun."],
            ].map(([t, d], i) => (
              <div key={t} className="rounded-2xl border border-line bg-white p-6 shadow-sm">
                <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-sm font-semibold text-brand">{i + 1}</div>
                <h3 className="text-lg font-semibold">{t}</h3>
                <p className="mt-2 text-sm text-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="topik" className="bg-white">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-20 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">Topik yang Anda tentukan sendiri</h2>
              <p className="mt-3 text-muted">
                Salon butuh kebersihan dan antrean. Aplikasi butuh bug dan tagihan. Pilih templat atau tulis topik Anda sendiri dengan deskripsi singkat,
                lalu klasifikasi ulang seluruh review.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-background p-6">
              {[
                ["Layanan / klinik / salon", ["Kebersihan", "Antrean & jadwal", "Staf & sikap", "Harga & promo", "Hasil & efek", "Fasilitas"]],
                ["Software / aplikasi", ["Bug & error", "Performa", "Kemudahan pakai", "Tagihan", "Dukungan", "Fitur"]],
                ["Restoran / kafe", ["Makanan", "Layanan", "Kebersihan", "Harga", "Antrean", "Suasana"]],
              ].map(([name, chips]) => (
                <div key={name as string} className="mb-5 last:mb-0">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{name as string}</div>
                  <div className="flex flex-wrap gap-2">
                    {(chips as string[]).map((c) => <span key={c} className="rounded-full border border-line bg-white px-3 py-1 text-sm">{c}</span>)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="tata-kelola" className="mx-auto max-w-6xl px-6 py-20">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">ROADMAP · SEGERA</span>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">Tata kelola yang sederhana</h2>
              <p className="mt-3 text-muted">Setiap review punya status dan penanggung jawab. Tim tahu apa yang sudah ditangani dan apa yang belum.</p>
            </div>
            <StatusDiagram />
          </div>
        </section>

        <section id="harga" className="bg-white">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="text-3xl font-semibold tracking-tight">Harga</h2>
            <p className="mt-2 text-muted">Self-host gratis. Versi cloud sedang disiapkan, harga di bawah masih indikatif.</p>
            <div className="mt-8 grid gap-4 md:grid-cols-4">
              {[
                { n: "Self-host", p: "Gratis", d: ["Fitur inti", "API key sendiri", "Tanpa batas review"], cta: "Mulai sekarang", href: "/inbox", on: true },
                { n: "Starter", p: "~$15/bln", d: ["5.000 review/bulan", "2 anggota tim", "Topik kustom"], cta: "Segera hadir" },
                { n: "Pro", p: "~$49/bln", d: ["50.000 review/bulan", "Aturan & integrasi", "Semua konektor"], cta: "Segera hadir" },
                { n: "Enterprise", p: "Kontrak", d: ["SSO & log audit", "SLA", "White-label"], cta: "Segera hadir" },
              ].map((x) => (
                <div key={x.n} className={`rounded-2xl border p-6 ${x.on ? "border-brand bg-brand-soft/40 shadow-sm" : "border-line bg-background"}`}>
                  <div className="text-sm font-semibold text-muted">{x.n}</div>
                  <div className="mt-1 text-2xl font-semibold">{x.p}</div>
                  <ul className="mt-4 space-y-1.5 text-sm text-muted">{x.d.map((d) => <li key={d}>✓ {d}</li>)}</ul>
                  {x.on ? <Link href={x.href!} className={`${primary} mt-6 w-full`}>{x.cta}</Link>
                        : <span className={`${btn} mt-6 w-full cursor-default border border-line text-muted`}>{x.cta}</span>}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl px-6 py-20">
          <h2 className="text-3xl font-semibold tracking-tight">Pertanyaan umum</h2>
          <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
                  {q}<span className="text-brand transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-6 pb-20">
          <div className="rounded-3xl bg-brand px-8 py-12 text-center text-white">
            <h2 className="text-3xl font-semibold tracking-tight">Mulai dari satu file CSV</h2>
            <p className="mx-auto mt-3 max-w-md text-indigo-100">Impor review Anda dan lihat topik serta prioritasnya dalam beberapa menit.</p>
            <Link href="/inbox" className={`${btn} mt-6 bg-white text-brand hover:bg-indigo-50`}>Coba demo</Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8 text-center text-sm text-muted">
        <Logo size={22} />
        <p className="mt-2">Klasifikasi sentimen review yang sederhana dan transparan.</p>
      </footer>
    </>
  );
}
