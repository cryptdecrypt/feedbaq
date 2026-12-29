import { SUPPORT } from "./site";
/** The help chat's knowledge. Every answer is written here, so it cannot invent a price; numbers come from the plan limits. Safe in the browser. */
import { BIZ_LIMITS, DRAFT_LIMITS, FREE_REPORT_DAYS, FREE_USERS, REVIEW_LIMITS, TEAM_LIMITS, usdPlans } from "./plan-limits";

export const REPO = "https://github.com/cryptdecrypt/feedbaq";
export { SUPPORT };

export type Lang = "en" | "id";
type Link = [string, string];
export type Topic = { about: string; q: [string, string]; a: [string, string]; links?: Link[] };

const n = (x: number) => x.toLocaleString("en-US");
const R = REVIEW_LIMITS, D = DRAFT_LIMITS;
const [E, , C, A] = (["echora", "kasora", "crewora", "all"] as const).map(usdPlans);
const price = (x: ReturnType<typeof usdPlans>[number]) => `$${x.price}/month or $${x.yearly}/year`;
const harga = (x: ReturnType<typeof usdPlans>[number]) => `$${x.price}/bulan atau $${x.yearly}/tahun`;

export const TOPICS = {
  greeting: {
    about: "Only a greeting, thanks or goodbye, with no question yet (hello, helo, hi, halo, selamat pagi, terima kasih)",
    q: ["Hello", "Halo"],
    a: ["Hello, Baqi here! What would you like to know about Feedbaq? Ask how to do something, or pick a question below.",
      "Halo, Baqi di sini! Mau tanya apa soal Feedbaq? Tanyakan cara melakukan sesuatu, atau pilih pertanyaan di bawah."],
  },
  plans: {
    about: "Prices, plans, how much it costs, what each plan includes, the difference between plans, which plan to choose, the three products Echora, Kasora and Crewora, buying only one, the All-in-One bundle",
    q: ["What plans and prices are there?", "Apa saja paket dan harganya?"],
    a: [`There are three products, sold one by one, plus All-in-One for all three. Every product has Free $0, Starter ${price(E[0])} and Business ${price(E[2])}. Pro is ${price(E[1])} for Echora and Kasora and ${price(C[1])} for Crewora. All-in-One: Starter ${price(A[0])}, Pro ${price(A[1])}, Business ${price(A[2])}. Echora (reviews with AI): ${n(R.trial)}, ${n(R.starter)}, ${n(R.pro)} and ${n(R.business)} reviews a month. Kasora (cashier and booking): ${n(BIZ_LIMITS.trial.sales)}, ${n(BIZ_LIMITS.starter.sales)}, ${n(BIZ_LIMITS.pro.sales)} and ${n(BIZ_LIMITS.business.sales)} sales a month. Crewora (staff and pay): ${FREE_USERS}, ${TEAM_LIMITS.starter}, ${TEAM_LIMITS.pro} and ${TEAM_LIMITS.business} people.`,
      `Ada tiga produk yang dijual satuan, ditambah All-in-One untuk ketiganya. Setiap produk punya Free $0, Starter ${harga(E[0])}, dan Business ${harga(E[2])}. Pro ${harga(E[1])} untuk Echora dan Kasora, ${harga(C[1])} untuk Crewora. All-in-One: Starter ${harga(A[0])}, Pro ${harga(A[1])}, Business ${harga(A[2])}. Echora (ulasan dengan AI): ${n(R.trial)}, ${n(R.starter)}, ${n(R.pro)}, dan ${n(R.business)} ulasan per bulan. Kasora (kasir dan booking): ${n(BIZ_LIMITS.trial.sales)}, ${n(BIZ_LIMITS.starter.sales)}, ${n(BIZ_LIMITS.pro.sales)}, dan ${n(BIZ_LIMITS.business.sales)} penjualan per bulan. Crewora (karyawan dan gaji): ${FREE_USERS}, ${TEAM_LIMITS.starter}, ${TEAM_LIMITS.pro}, dan ${TEAM_LIMITS.business} orang.`],
    links: [["See pricing", "/#pricing"]],
  },
  free_plan: {
    about: "The free plan, free trial, whether it costs nothing, whether a card is needed, what free leaves out",
    q: ["Is there a free plan?", "Apakah ada paket gratis?"],
    a: [`Yes, on all three products. It does not expire and needs no card. Echora: ${n(R.trial)} AI-analyzed reviews and ${D.trial} reply drafts a month, 1 source. Kasora: ${BIZ_LIMITS.trial.sales} sales and ${BIZ_LIMITS.trial.bookings} staff bookings a month. Crewora: ${FREE_USERS} people, attendance, leave and shifts. History goes back ${FREE_REPORT_DAYS} days. Payroll, branches, the location check and a logo on receipts are paid.`,
      `Ada, di ketiga produk. Tidak kedaluwarsa dan tanpa kartu. Echora: ${n(R.trial)} ulasan dianalisis AI dan ${D.trial} draf balasan per bulan, 1 sumber. Kasora: ${BIZ_LIMITS.trial.sales} penjualan dan ${BIZ_LIMITS.trial.bookings} booking staf per bulan. Crewora: ${FREE_USERS} orang, absensi, cuti, dan shift. Riwayat ${FREE_REPORT_DAYS} hari ke belakang. Penggajian, cabang, cek lokasi, dan logo di struk ada di paket berbayar.`],
    links: [["Start free", "/signup"]],
  },
  self_host: {
    about: "Self-hosting, running it on your own server, deploying it yourself, Docker, open source, source code, license, not using the hosted service",
    q: ["Can I host it myself?", "Bisa di-hosting sendiri?"],
    a: ["Yes. Feedbaq is open source (AGPL-3.0). Run it on your own server with Docker Compose, with no plan limits and nothing to pay us. You need your own API key for the review analysis service (see .env.example), and you look after updates and backups. The hosted plans are for those who would rather not run a server.",
      "Bisa. Feedbaq open source (AGPL-3.0). Jalankan di server sendiri dengan Docker Compose, tanpa batas paket dan tanpa bayar ke kami. Anda perlu kunci API sendiri untuk layanan analisis ulasan (lihat .env.example), dan Anda yang mengurus pembaruan serta backup. Paket hosted untuk yang tidak ingin mengurus server."],
    links: [["Source code and guide", REPO]],
  },
  features: {
    about: "What Feedbaq is, what it does, features, what the AI does with reviews, how it works, QR codes and posters, review and booking pages, printing",
    q: ["What does Feedbaq do?", "Feedbaq bisa apa saja?"],
    a: ["Feedbaq makes three products. Echora reads each customer review, recommends one next step (escalate, reply, log the idea, thank, or ignore), alerts you about urgent ones and drafts a reply when you ask. Kasora is a cashier with online booking, customers, stock, expenses and reports. Crewora handles staff attendance, leave, shifts and payroll.",
      "Feedbaq punya tiga produk. Echora membaca tiap ulasan pelanggan, menyarankan satu langkah (eskalasi, balas, catat ide, ucapkan terima kasih, atau abaikan), memberi tahu ulasan mendesak, dan membuat draf balasan saat diminta. Kasora adalah kasir dengan booking online, pelanggan, stok, pengeluaran, dan laporan. Crewora mengurus absensi, cuti, shift, dan penggajian karyawan."],
    links: [["How it works", "/#decisions"]],
  },
  connect: {
    about: "Bringing reviews in: connecting sources, Google Sheets, Google Forms, CSV upload, API, importing, sync frequency",
    q: ["How do I bring in my reviews?", "Bagaimana memasukkan ulasan?"],
    a: ["Add a Google Form, Sheet or CSV link and Feedbaq pulls new rows on a schedule, upload a CSV file, send reviews through the API, or share your review page and its QR code. The link must be public and have a column named review or text; rating and date are optional.",
      "Tambahkan tautan Google Form, Sheet, atau CSV agar baris baru ditarik terjadwal, unggah berkas CSV, kirim lewat API, atau bagikan halaman ulasan beserta kode QR-nya. Tautan harus publik dan punya kolom bernama review, text, atau ulasan; rating dan tanggal opsional."],
    links: [["Connectors", "/connectors"]],
  },
  google_reviews: {
    about: "Google Business Profile, Google Maps reviews, pulling or replying to Google reviews automatically",
    q: ["Do you pull Google reviews?", "Apakah menarik ulasan Google?"],
    a: ["Not automatically yet. You can put your Google review link on your review page and receipts, and bring reviews in through a Google Form or Sheet, the API or a CSV upload.",
      "Belum otomatis. Anda bisa memasang tautan ulasan Google di halaman ulasan dan struk, serta memasukkan ulasan lewat Google Form atau Sheet, API, atau unggah CSV."],
  },
  replies_alerts: {
    about: "Reply drafts, automatic replies, alerts and notifications, webhook, Telegram, assigning reviews, rules",
    q: ["Does the AI reply by itself?", "Apakah AI membalas sendiri?"],
    a: ["No. It writes a draft that you read, edit and send yourself. Urgent reviews can alert you on Telegram or a webhook, and rules can assign or tag new reviews automatically.",
      "Tidak. AI menulis draf yang Anda baca, ubah, dan kirim sendiri. Ulasan mendesak bisa memberi tahu lewat Telegram atau webhook, dan aturan otomatis bisa menugaskan atau menandai ulasan baru."],
  },
  payment: {
    about: "How to pay, payment methods, card, PayPal, currency, rupiah, monthly or yearly billing, invoices, discount codes",
    q: ["How can I pay?", "Bagaimana cara bayar?"],
    a: ["By card, Apple Pay or PayPal in US dollars, monthly or yearly (yearly saves 20%), renewed until you cancel. Paddle handles the payment and sends the invoice. Create a free account first, then upgrade in Billing.",
      "Dengan kartu, Apple Pay, atau PayPal dalam dolar AS, bulanan atau tahunan (tahunan hemat 20%), diperpanjang sampai Anda batalkan. Pembayaran dan tagihan diurus Paddle. Buat akun gratis dulu, lalu upgrade di Billing."],
    links: [["Billing", "/billing"]],
  },
  cancel: {
    about: "Cancelling a subscription, refunds, money back, switching or downgrading plans, being charged by mistake",
    q: ["How do I cancel or switch plans?", "Cara batal atau ganti paket?"],
    a: [`Cancel any time using the link in your Paddle receipt email, or write to ${SUPPORT}, which also helps you switch plans. You keep access until the end of the paid period. Payments are not refunded, except where the law requires it.`,
      `Batalkan kapan saja lewat tautan di email tanda terima Paddle, atau tulis ke ${SUPPORT}, yang juga membantu ganti paket. Akses tetap berlaku sampai akhir masa yang sudah dibayar. Pembayaran tidak dikembalikan, kecuali diwajibkan hukum.`],
    links: [["Refund policy", "/legal/refunds"]],
  },
  limits: {
    about: "Reaching the monthly limit or quota, what happens when it runs out, bonus reviews, promo codes, referrals",
    q: ["What if I reach my limit?", "Kalau kuota habis bagaimana?"],
    a: ["In Echora, AI analysis pauses until next month, or resumes right away if you upgrade or use bonus reviews from a promo code or an invitation. In Kasora you are asked to upgrade before recording more. Nothing is deleted.",
      "Di Echora, analisis AI berhenti sampai bulan depan, atau langsung jalan lagi jika Anda upgrade atau memakai ulasan bonus dari kode promo atau undangan. Di Kasora Anda diminta upgrade sebelum mencatat lagi. Data tidak dihapus."],
  },
  account: {
    about: "Signing in, password reset, confirmation email, Google sign-in, team members and roles, deleting the account",
    q: ["I cannot sign in", "Saya tidak bisa masuk"],
    a: [`Use "Forgot password" on the sign-in page; the link arrives by email, so check spam. New accounts must confirm their email first. Team members are added by an admin on the Team page. Still stuck? Write to ${SUPPORT}.`,
      `Pakai "Forgot password" di halaman masuk; tautannya dikirim ke email, cek juga folder spam. Akun baru harus konfirmasi email dulu. Anggota tim ditambahkan admin di halaman Team. Masih gagal? Tulis ke ${SUPPORT}.`],
    links: [["Reset password", "/forgot"]],
  },
  privacy: {
    about: "Data safety, privacy, where data is stored, exporting or deleting data, training on customer data",
    q: ["Is my data safe?", "Apakah data saya aman?"],
    a: ["Emails, phone numbers, links, card numbers and tokens are removed before a review is analyzed, and your reviews are not used to train our own models. You can export your data and delete it yourself in Settings.",
      "Email, nomor telepon, tautan, nomor kartu, dan token dihapus sebelum ulasan dianalisis, dan ulasan Anda tidak dipakai melatih model kami. Data bisa Anda ekspor dan hapus sendiri di Settings."],
    links: [["Privacy policy", "/legal/privacy"]],
  },
  cashier: {
    about: "Cashier, point of sale, receipts, bookings, appointments, stock, customers, expenses, reports",
    q: ["Is there a cashier and booking?", "Apakah ada kasir dan booking?"],
    a: ["Yes, that is Kasora, from its Free plan up: cashier with cash drawer and receipts, online booking with WhatsApp reminders, customer records, stock, expenses and reports.",
      "Ada, namanya Kasora, mulai dari paket Free: kasir dengan laci kas dan struk, booking online dengan pengingat WhatsApp, data pelanggan, stok, pengeluaran, dan laporan."],
    links: [["See Kasora", "/#kasora"]],
  },
  contact: {
    about: "Talking to a human, contacting support, reporting a bug or problem, complaints about Feedbaq",
    q: ["How do I reach a person?", "Bagaimana menghubungi manusia?"],
    a: [`Write to ${SUPPORT}. Signed-in users can also report a bug in the app, with a reward for valid reports.`,
      `Tulis ke ${SUPPORT}. Pengguna yang sudah masuk juga bisa melaporkan bug di aplikasi, dengan hadiah untuk laporan yang valid.`],
    links: [["Email support", `mailto:${SUPPORT}`], ["Report a bug", "/report-bug"]],
  },
} satisfies Record<string, Topic>;

export type TopicKey = keyof typeof TOPICS;
export const QUICK: TopicKey[] = ["plans", "free_plan", "features", "self_host", "cancel", "contact"];
export const FALLBACK: [string, string] = [
  `I can only answer questions about Feedbaq: features, plans, billing, self-hosting and your account. Try one of the questions below, or write to ${SUPPORT}.`,
  `Saya hanya menjawab soal Feedbaq: fitur, paket, pembayaran, self-hosting, dan akun. Coba salah satu pertanyaan di bawah, atau tulis ke ${SUPPORT}.`,
];

export const reply = (key: string | null, lang: Lang) => {
  const t: Topic | undefined = key && Object.hasOwn(TOPICS, key) ? TOPICS[key as TopicKey] : undefined;
  const i = lang === "id" ? 1 : 0;
  return t ? { answer: t.a[i], links: t.links ?? [] } : { answer: FALLBACK[i], links: [["Email support", `mailto:${SUPPORT}`]] as Link[] };
};
