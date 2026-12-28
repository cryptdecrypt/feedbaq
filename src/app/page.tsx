import { AiSection } from "@/components/AiSection";
import Link from "next/link";
import { Phone, Tablet } from "@/components/Devices";
import { FlowDiagram } from "@/components/FlowDiagram";
import { HeroSlides } from "@/components/HeroSlides";
import { Logo } from "@/components/Logo";
import { Pricing } from "@/components/Pricing";
import { InsightsPanel, ReviewFan } from "@/components/ProductPreviews";
import { ProductShowcase } from "@/components/ProductShowcase";
import { Reveal } from "@/components/Reveal";
import { SiteHeader } from "@/components/SiteHeader";
import { SneakPeek } from "@/components/SneakPeek";
import { DECISION_META, type Decision } from "@/lib/decision";
import FAQ from "@/lib/faq";
import { SUPPORT } from "@/lib/site";

const btn = "inline-flex items-center justify-center rounded-full px-6 py-3 text-[15px] font-semibold transition";
const primary = `${btn} bg-brand text-white shadow-lg shadow-indigo-600/25 hover:bg-brand-dark`;
const ghost = `${btn} border border-foreground/20 bg-white text-foreground hover:border-foreground/50`;
const eyebrow = "text-sm font-semibold text-brand";
const h2 = "mt-2 text-4xl font-bold leading-[1.1] md:text-5xl";

const KEY: { d: Decision; when: string; quote: string }[] = [
  { d: "escalate", when: "Serious, or about to leave. An owner acts today.", quote: "Allergic reaction after the treatment. I want a refund." },
  { d: "reply", when: "A real problem or a question. AI drafts the answer for you to check and send.", quote: "Booked for 9:00, seen at 10:30, no update." },
  { d: "idea", when: "A suggestion worth tracking, kept out of the complaint queue.", quote: "Would love online booking and Sunday hours." },
  { d: "thank", when: "Praise. Say thanks, or share it with the team.", quote: "Friendly therapist, comfortable place. Will be back." },
  { d: "none", when: "Neutral or minor. Nothing to do, so no time lost.", quote: "Okay, nothing special." },
  { d: "ignore", when: "Spam or unrelated. Out of your way.", quote: "Buy cheap followers now!!" },
];

const COMPARE = [
  ["What you pay for", "Each location or each seat", "One flat price per workspace"],
  ["Adding a teammate", "Often costs extra", "Unlimited on paid plans, at no extra cost"],
  ["Seeing the price", "Often after a sales call", "On this page"],
  ["Cashier, bookings and customers", "Usually a separate tool", "Included in every plan"],
  ["Staff attendance and shifts", "Usually a separate tool", "Included in every plan"],
  ["Payroll and branches", "Usually a separate tool", "Included in paid plans"],
];


const PILLARS = [
  { href: "#cashier", name: "Sell", text: "Cashier, barcode, receipts, online booking, customers and reports.", tone: "text-indigo-700" },
  { href: "#team", name: "Run your team", text: "Roles, attendance, leave, shifts, overtime, claims, payroll and branches.", tone: "text-fuchsia-700" },
  { href: "#decisions", name: "Grow your reputation", text: "AI gives every review a decision, puts the urgent ones first and drafts your reply.", tone: "text-emerald-700" },
];

const DAY = [
  ["Open", "Count the drawer, open the shift. Staff clock in from their own phone."],
  ["Sell", "Scan or tap, take payment, send the receipt with a review link."],
  ["Serve", "Online bookings land in the calendar. Swaps and leave wait for your approval."],
  ["Listen", "A review comes in. AI decides: escalate, reply or thank."],
  ["Close", "Check the drawer and the day's sales. At month end, finalise payroll."],
];

const ROWS = [
  { id: "cashier", name: "Point of sale", title: "Sell, take payment and close the day.", tone: "bg-gradient-to-br from-indigo-600 to-violet-600",
    text: "Tap the items, choose how the customer pays and send the receipt. Open a shift in the morning and count the drawer at night.",
    points: ["Cash, card, bank transfer and QR, plus pay later on paid plans", "Barcode scanning, saved orders, tax and service charge", "See at once whether the drawer is over or short"],
    art: <Tablet src="/shots/pos.png" alt="Feedbaq cashier screen" /> },
  { id: "bookings", name: "Bookings and customers", title: "Fill the calendar and remember every visit.", tone: "bg-gradient-to-br from-sky-500 to-indigo-600",
    text: "Customers book from your link. You see who is coming, what they bought before and what they still owe.",
    points: ["A booking page with your services and opening hours", "Charge a booking straight from the calendar", "WhatsApp reminders and receipts that ask for a review"],
    art: <Phone src="/shots/booking.png" alt="Online booking page" className="mx-auto w-56" /> },
  { id: "reports", name: "Reports", title: "Know what sold and what is left.", tone: "bg-gradient-to-br from-emerald-500 to-teal-600",
    text: "Sales, expenses and estimated profit by day, with best sellers and low stock on the same page.",
    points: ["Takings by payment method and by staff member", "Stock that goes down with each sale", "Download your sales as a spreadsheet file"],
    art: <Tablet src="/shots/reports.png" alt="Feedbaq sales report" /> },
  { id: "team", name: "Attendance and shifts", title: "Know who is working, and when.", tone: "bg-gradient-to-br from-fuchsia-600 to-purple-700",
    text: "Each person signs in to their own account. They clock in, see their week and ask for what they need. You approve.",
    points: ["Clock in and out, lateness, leave and an optional location check on paid plans", "Weekly shift schedule and shift swaps", "Overtime, expense claims and salary advances with your approval"],
    art: <Tablet src="/shots/schedule.png" alt="Weekly shift schedule and staff requests" /> },
  { id: "payroll", name: "Payroll and branches", title: "Month end, from the records you already have.", tone: "bg-gradient-to-br from-rose-500 to-fuchsia-700",
    text: "Salary, overtime, claims, late days, unpaid leave and loan repayments add up to a payslip you check before you finalise.",
    points: ["On paid plans. Only the owner and the employee see a salary", "Branches with their own clock-in location and sales totals; stock is shared", "Tax and social insurance are not calculated, and no money is transferred"],
    art: <Tablet src="/shots/payroll.png" alt="Monthly payroll with a payslip breakdown" /> },
];

const TYPES = [
  { name: "Café and food", tone: "bg-indigo-600", text: "Keep a table's order open, then take payment when they leave.", uses: ["Saved orders", "Service charge and tax", "Best sellers"] },
  { name: "Salon and wellness", tone: "bg-fuchsia-700", text: "Let clients pick a time, and know who served them.", uses: ["Online booking", "Sales by staff", "Visit history"] },
  { name: "Shop and retail", tone: "bg-sky-700", text: "Scan, sell and see what needs restocking.", uses: ["Barcode", "Stock levels", "Cash drawer"] },
  { name: "Services", tone: "bg-teal-700", text: "Laundry, repair or studio: record the job and the unpaid balance.", uses: ["Pay later", "Part payments", "WhatsApp follow-up"] },
];

const FOOT = {
  Product: [["For your shop", "/#business"], ["For your team", "/#team"], ["AI decisions", "/#decisions"], ["Products", "/#products"], ["What the AI does", "/#ai"], ["Pricing", "/#pricing"], ["Sign in", "/login"]],
  Resources: [["Docs", "/docs"], ["FAQ", "/#faq"], ["Rating calculator", "/tools/review-rating-calculator"], ["Self-hosting", "https://github.com/cryptdecrypt/feedbaq"], ["Support", `mailto:${SUPPORT}`]],
  Legal: [["Privacy", "/legal/privacy"], ["Terms", "/legal/terms"], ["Refunds", "/legal/refunds"]],
};

export default function Landing() {
  return (
    <>
      <div className="hero-band text-white">
        <div className="text-foreground"><SiteHeader /></div>
        <main><HeroSlides /></main>
      </div>

      <section aria-label="What is inside" className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <p className="text-center text-sm font-semibold text-muted">One all-in-one app, three jobs done</p>
          <ul className="mt-5 grid gap-4 md:grid-cols-3">
            {PILLARS.map((p) => (
              <li key={p.name}><a href={p.href} className="block h-full rounded-3xl border border-line p-6 transition-colors hover:border-brand">
                <h2 className={`text-2xl font-bold ${p.tone}`}>{p.name} <span aria-hidden="true">→</span></h2>
                <p className="mt-2 text-[15px] text-muted">{p.text}</p>
              </a></li>
            ))}
          </ul>
        </div>
      </section>

      <section id="decisions" className="mx-auto max-w-6xl px-6 py-20">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className={eyebrow}>Our signature: AI decision classification</div>
          <h2 className={h2}>Not just a sentiment score. A decision.</h2>
          <p className="mt-3 text-muted">Feelings and star charts tell you what happened. Feedbaq sorts every review into one of six decisions, so you know who to answer first and what can wait.</p>
        </Reveal>
        <Reveal className="mt-14"><ReviewFan /></Reveal>
        <Reveal className="mt-20">
          <div className="overflow-hidden rounded-3xl border border-line bg-white">
            {KEY.map((k) => (
              <div key={k.d} className="grid items-center gap-x-8 gap-y-1 border-b border-line px-6 py-5 last:border-0 md:grid-cols-[180px_1fr_1fr]">
                <div className="flex items-center gap-3"><span className={`h-8 w-1.5 rounded-full ${DECISION_META[k.d].bar}`} /><span className="font-display text-lg font-semibold">{DECISION_META[k.d].label}</span></div>
                <p className="text-[15px]">{k.when}</p>
                <p className="text-[15px] italic text-muted">“{k.quote}”</p>
              </div>
            ))}
          </div>
          <p className="mt-5 text-center text-sm text-muted">When the AI is not sure, it marks the review with a “?” so a person can take a quick second look.</p>
        </Reveal>
      </section>

      <AiSection />

      <section aria-labelledby="day" className="bg-white">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <Reveal className="mx-auto max-w-2xl text-center">
            <div className={eyebrow}>A day in your shop</div>
            <h2 id="day" className={h2}>From opening the drawer to closing it.</h2>
          </Reveal>
          <Reveal>
            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {DAY.map(([t, d], i) => (
                <li key={t} className="rounded-3xl border border-line p-5">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-sm font-bold text-white" aria-hidden="true">{i + 1}</span>
                  <h3 className="mt-3 text-lg font-semibold">{t}</h3>
                  <p className="mt-1 text-sm text-muted">{d}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      <SneakPeek />

      <div id="business">
        {ROWS.map((r, i) => (
          <section key={r.id} id={r.id} className={i % 2 ? "bg-white" : ""}>
            <Reveal className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-16 md:py-20 lg:grid-cols-2 lg:gap-16">
              <div className={`rounded-[2rem] p-6 md:p-10 ${r.tone} ${i % 2 ? "lg:order-2" : ""}`}>{r.art}</div>
              <div>
                <div className={eyebrow}>{r.name}</div>
                <h2 className={h2}>{r.title}</h2>
                <p className="mt-4 max-w-md text-muted">{r.text}</p>
                <ul className="mt-6 max-w-md divide-y divide-line border-y border-line">
                  {r.points.map((t) => <li key={t} className="flex gap-3 py-3 text-[15px]"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden="true" />{t}</li>)}
                </ul>
                <Link href="/signup" className="mt-6 inline-flex min-h-11 items-center gap-1 font-semibold text-brand hover:underline">Try it free →</Link>
              </div>
            </Reveal>
          </section>
        ))}
      </div>

      <section className="mx-auto max-w-6xl px-6 py-20">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className={eyebrow}>For every kind of business</div>
          <h2 className={h2}>Set up around how you sell.</h2>
        </Reveal>
        <Reveal className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TYPES.map((t) => (
            <div key={t.name} className={`flex flex-col rounded-3xl p-6 text-white ${t.tone}`}>
              <h3 className="text-xl font-bold">{t.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/90">{t.text}</p>
              <ul className="mt-5 space-y-1 border-t border-white/25 pt-4 text-sm font-semibold">{t.uses.map((u) => <li key={u}>{u}</li>)}</ul>
            </div>
          ))}
        </Reveal>
      </section>

      <section id="products" className="mx-auto max-w-6xl px-6 py-16">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className={eyebrow}>Products</div>
          <h2 className={h2}>One workspace for the whole shop.</h2>
          <p className="mt-3 text-muted">Pick a product to see what it does.</p>
        </Reveal>
        <Reveal className="mt-10"><ProductShowcase /></Reveal>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-6 py-12">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className={eyebrow}>How it works</div>
          <h2 className={h2}>What happens to a review.</h2>
          <p className="mt-3 text-muted">Connect a source once. New reviews are then pulled on your schedule and go through these five steps.</p>
        </Reveal>
        <Reveal className="mt-10"><FlowDiagram /></Reveal>
      </section>

      <section id="sources" className="mx-auto max-w-6xl px-6 py-16">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className={eyebrow}>Sources</div>
          <h2 className={h2}>Reviews come to you. No uploads.</h2>
          <p className="mt-3 text-muted">Set how often Feedbaq checks each source: every hour, every day or every week. Pulled reviews are read by AI as they arrive, and urgent ones are sent to Telegram, Slack or Discord.</p>
        </Reveal>
        <Reveal className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl bg-white p-6 shadow-md shadow-indigo-900/5">
            <div className="text-sm font-semibold text-green-700">Available today</div>
            <ul className="mt-3 space-y-3 text-[15px]">
              {[["Google Form or Sheet", "Collect reviews with a Google Form or Sheet. We read the published CSV link every hour, day or week."], ["API", "Push reviews from your booking tool, store or website."], ["App Store, Google Play and Trustpilot (beta)", "Connect with your own API key or service account."], ["File upload", "Trustpilot, Google Play and any other CSV export."], ["WooCommerce", "Product reviews from your own store, with a read-only key."], ["Telegram, Slack and Discord alerts", "Urgent reviews are sent to you as soon as AI reads them."], ["Review us on Google", "Put your Google review link on your review page and receipts."]].map(([t, d]) => (
                <li key={t}><b>{t}.</b> <span className="text-muted">{d}</span></li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl bg-white p-6 shadow-md shadow-indigo-900/5">
            <div className="text-sm font-semibold text-slate-600">Reviews somewhere else?</div>
            <p className="mt-3 text-[15px] text-muted">Export them as a CSV and upload once, or push them from your own system with the API. They get the same AI analysis, the same alert and the same reply draft as any connected source.</p>
          </div>
        </Reveal>
      </section>

      <section className="dark-glow text-white">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal className="mx-auto max-w-2xl text-center">
            <div className="text-sm font-semibold text-cyan-300">Built to save your team time</div>
            <h2 className="mt-2 text-4xl font-bold leading-[1.1] md:text-5xl">Less sorting. More customers kept.</h2>
            <p className="mt-3 text-white/70">You can see why: every recommendation shows the scores behind it, ready to filter and export.</p>
            <p className="mx-auto mt-5 max-w-xl rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm text-white/80">Upgrade to Pro for 15,000 AI-analyzed reviews and 1,000 AI reply drafts a month, so unhappy customers hear from you while there is still time to win them back. <Link href="/#pricing" className="font-semibold text-white underline">See plans</Link></p>
          </Reveal>
          <Reveal className="mt-12"><InsightsPanel /></Reveal>
          <Reveal className="mx-auto mt-14 grid max-w-5xl gap-8 md:grid-cols-3">
            {[["One standard", "Every review is judged on the same questions, so your team works from the same priorities."],
              ["Grows with you", "Move up a plan as your reviews grow. Pricing is flat per workspace, with no per-seat or per-location fees."],
              ["Nothing hidden", "Low ratings are never removed or played down. Borderline cases are flagged for you."]].map(([t, d]) => (
              <div key={t}><h3 className="text-xl font-semibold">{t}</h3><p className="mt-2 text-[15px] leading-relaxed text-white/70">{d}</p></div>
            ))}
          </Reveal>
        </div>
      </section>

      <section id="topics" className="mx-auto max-w-6xl px-6 pb-24 pt-16">
        <Reveal className="grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl border border-line bg-white p-8">
            <div className={eyebrow}>Your categories</div>
            <h3 className="mt-2 text-2xl font-bold">Your business. Your categories.</h3>
            <p className="mt-3 text-muted">Start from a template for services, software or restaurants, or define your own topics, then reclassify your whole history in one click.</p>
          </div>
          <div id="workflow" className="rounded-3xl border border-line bg-white p-8">
            <div className={eyebrow}>Teamwork</div>
            <h3 className="mt-2 text-2xl font-bold">No review gets forgotten.</h3>
            <p className="mt-3 text-muted">Give every review an owner and a status, add internal notes, control access by role and keep a full audit trail.</p>
          </div>
        </Reveal>
      </section>

      <section id="pricing" className="mesh-soft">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal className="mx-auto max-w-2xl text-center">
            <div className={eyebrow}>Pricing</div>
            <h2 className={h2}>AI in every plan. One flat price.</h2>
            <p className="mt-3 text-muted">Start free. Upgrade when you have more reviews than the free plan covers. No contract, no per-seat or per-location fees.</p>
          </Reveal>
          <Pricing />

          <Reveal className="mt-16 grid gap-5 md:grid-cols-3">
            {[["Start free, stay free", "100 AI-analyzed reviews every month at no cost, with no card and no expiry. Import your own reviews and judge the results before you spend anything."],
              ["Launch offer: LAUNCH500", "500 bonus reviews for each of the first 200 workspaces. Enter the code at sign-up or in Billing."],
              ["Refer and earn", "When a colleague analyzes their first review, you both receive 200 bonus reviews, for up to 10 referrals."]].map(([t, d]) => (
              <div key={t} className="rounded-3xl bg-white p-6 shadow-md shadow-indigo-900/5"><h3 className="text-lg font-semibold">{t}</h3><p className="mt-2 text-[15px] text-muted">{d}</p></div>
            ))}
          </Reveal>

          <Reveal className="mt-20">
            <h3 className="text-2xl font-bold">Pay for your business, not for every seat</h3>
            <p className="mt-2 max-w-2xl text-[15px] text-muted">Bring your whole team and keep the same bill. Your money goes into serving customers, not into counting logins.</p>
            <div className="mt-5 overflow-x-auto rounded-3xl bg-white p-4 shadow-xl shadow-indigo-900/5 md:p-6">
              <table className="w-full min-w-[560px] text-left text-[15px]">
                <thead className="text-sm text-muted"><tr className="border-b border-line"><th className="py-3 pr-4 font-medium"><span className="sr-only">Topic</span></th><th className="pr-4 font-medium">Typical review platforms</th><th className="rounded-t-xl bg-brand-soft px-4 font-bold text-brand">Feedbaq</th></tr></thead>
                <tbody>
                  {COMPARE.map(([topic, them, us]) => (
                    <tr key={topic} className="border-b border-line last:border-0">
                      <th scope="row" className="py-3 pr-4 font-semibold">{topic}</th><td className="pr-4 text-muted">{them}</td><td className="bg-brand-soft px-4 font-semibold text-brand">{us}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 max-w-2xl text-xs text-muted">Based on public price information for several review platforms, checked in December 2026. Plans and prices vary and may have changed. Some of them include features Feedbaq does not, such as listings management.</p>
            <div className="mt-5"><Link href="/signup" className={primary}>Start free</Link></div>
          </Reveal>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-6xl px-6 py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className={eyebrow}>Support</div>
          <h2 className={h2}>Frequently asked questions</h2>
        </Reveal>
        <Reveal className="mt-12 grid gap-x-12 md:grid-cols-2">
          {[FAQ.filter((_, i) => i % 2 === 0), FAQ.filter((_, i) => i % 2 === 1)].map((col, ci) => (
            <div key={ci} className="divide-y divide-line border-y border-line">
              {col.map(([q, a]) => (
                <details key={q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                    {q}<span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-lg leading-none text-muted transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted">{a}</p>
                </details>
              ))}
            </div>
          ))}
        </Reveal>
      </section>

      <section className="px-4 pb-16 sm:px-6">
        <Reveal className="mesh mx-auto max-w-6xl rounded-[2rem] border border-white px-6 py-16 shadow-xl shadow-indigo-900/5 text-center md:py-20">
          <h2 className="mx-auto max-w-2xl text-4xl font-bold leading-[1.1] md:text-5xl">Run your whole shop. Know who needs you today.</h2>
          <p className="mx-auto mt-4 max-w-md text-muted">Start free with the cashier, your team and 100 AI-decided reviews every month. No card, no contract.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/signup" className={primary}>Start free</Link><Link href="/#decisions" className={ghost}>See the AI decisions</Link></div>
        </Reveal>
      </section>

      <footer className="bg-[var(--ink)] text-white/70">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div><span className="text-white"><Logo size={26} /></span><p className="mt-4 max-w-xs text-sm">The all-in-one app for shops and outlets: sell, run your team and grow your reputation with AI that decides what each review needs.</p></div>
          {Object.entries(FOOT).map(([h, items]) => (
            <div key={h}><div className="text-sm font-semibold text-white">{h}</div>
              <ul className="mt-3 space-y-2 text-sm">{items.map(([t, u]) => <li key={t}>{u.startsWith("http") || u.startsWith("mailto") ? <a href={u} className="hover:text-white">{t}</a> : <Link href={u} className="hover:text-white">{t}</Link>}</li>)}</ul></div>
          ))}
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">© {new Date().getFullYear()} Feedbaq. Open source under AGPL-3.0.</div>
      </footer>
    </>
  );
}
