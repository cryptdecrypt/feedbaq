import { AiSection } from "@/components/AiSection";
import { BIZ_LABEL, BIZ_LIMITS, PAID_ROWS, type BizKind } from "@/lib/plan-limits";
import Link from "next/link";
import { Phone, Tablet } from "@/components/Devices";
import { FlowDiagram } from "@/components/FlowDiagram";
import { HeroSlides } from "@/components/HeroSlides";
import { Logo } from "@/components/Logo";
import { InsightsPanel, ProductPreviews, ReviewFan } from "@/components/ProductPreviews";
import { ProductShowcase } from "@/components/ProductShowcase";
import { Reveal } from "@/components/Reveal";
import { SiteHeader } from "@/components/SiteHeader";
import { SneakPeek } from "@/components/SneakPeek";
import { StatusDiagram } from "@/components/StatusDiagram";
import { DECISION_META, type Decision } from "@/lib/decision";
import FAQ from "@/lib/faq";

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

const PLANS = [
  { n: "Free", p: "$0", vol: "100", best: "Trying it on your own business", more: "AI review analysis, 10 AI reply drafts, 1 source, daily sync, 2 team members, 7 days of sales reports. No card needed." },
  { n: "Starter", p: "$7/mo", vol: "2,000", best: "One location or a small team", more: "Hourly sync, 100 AI reply drafts, unlimited team members, pay later and full sales history" },
  { n: "Pro", p: "$17/mo", vol: "15,000", best: "Growing teams that reply at scale", more: "1,000 AI reply drafts a month in 7+ languages" },
  { n: "Business", p: "$47/mo", vol: "50,000", best: "Multi-brand and high volume", more: "5,000 AI reply drafts, priority support, guided onboarding" },
];

const COMPARE = [
  ["What you pay for", "Each location or each seat", "One flat price per workspace"],
  ["Adding a teammate", "Often costs extra", "Unlimited on paid plans, at no extra cost"],
  ["Seeing the price", "Often after a sales call", "On this page"],
  ["Monthly entry price", "From $25 a seat to $399, on published examples", "From $7, with a free plan"],
  ["Cashier, bookings and customers", "Usually a separate tool", "Included in every plan"],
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
];

const TYPES = [
  { name: "Café and food", tone: "bg-indigo-600", text: "Keep a table's order open, then take payment when they leave.", uses: ["Saved orders", "Service charge and tax", "Best sellers"] },
  { name: "Salon and wellness", tone: "bg-fuchsia-700", text: "Let clients pick a time, and know who served them.", uses: ["Online booking", "Sales by staff", "Visit history"] },
  { name: "Shop and retail", tone: "bg-sky-700", text: "Scan, sell and see what needs restocking.", uses: ["Barcode", "Stock levels", "Cash drawer"] },
  { name: "Services", tone: "bg-teal-700", text: "Laundry, repair or studio: record the job and the unpaid balance.", uses: ["Pay later", "Part payments", "WhatsApp follow-up"] },
];

const FOOT = {
  Product: [["For your shop", "/#business"], ["Products", "/#products"], ["What the AI does", "/#ai"], ["Pricing", "/#pricing"], ["Sign in", "/login"]],
  Resources: [["FAQ", "/#faq"], ["Support", "mailto:support@feedbaq.my.id"]],
  Legal: [["Privacy", "/legal/privacy"], ["Terms", "/legal/terms"], ["Refunds", "/legal/refunds"]],
};

export default function Landing() {
  return (
    <>
      <div className="hero-band text-white">
        <div className="text-foreground"><SiteHeader /></div>
        <main><HeroSlides /></main>
      </div>

      <div className="border-b border-line bg-white">
        <ul className="mx-auto flex max-w-6xl flex-wrap justify-center gap-x-8 gap-y-2 px-6 py-5 text-sm font-semibold text-muted">
          {["Cash and card", "Cash drawer shifts", "Pay later", "Online booking", "WhatsApp receipts", "Customer reviews", "Sales reports"].map((t) => <li key={t}>{t}</li>)}
        </ul>
      </div>

      <SneakPeek />

      <AiSection />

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
          <h2 className={h2}>One workspace for every review.</h2>
          <p className="mt-3 text-muted">Pick a product to see what it does.</p>
        </Reveal>
        <Reveal className="mt-10"><ProductShowcase /></Reveal>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-6 py-12">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className={eyebrow}>How it works</div>
          <h2 className={h2}>From raw reviews to a clear next step.</h2>
          <p className="mt-3 text-muted">Connect once, and everything after runs on its own: new reviews are pulled on your schedule, decided and routed to your team.</p>
        </Reveal>
        <Reveal className="mt-14"><ProductPreviews /></Reveal>
        <Reveal className="mt-16"><FlowDiagram /></Reveal>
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

      <section id="decisions" className="mx-auto max-w-6xl px-6 py-20">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className={eyebrow}>What to do next</div>
          <h2 className={h2}>Every review gets a clear next step.</h2>
          <p className="mt-3 text-muted">Charts tell you what happened. Feedbaq tells you who to answer first, so an upset customer is not left waiting.</p>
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

      <section id="topics" className="mx-auto max-w-6xl px-6 py-24">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <div className={eyebrow}>Your categories</div>
            <h2 className={h2}>Your business. Your categories.</h2>
            <p className="mt-4 max-w-md text-muted">Every business measures quality differently. Start from a template for services, software or restaurants, or define your own topics, then reclassify your entire history in one click.</p>
          </Reveal>
          <Reveal className="mesh-soft space-y-5 rounded-[2rem] p-6 md:p-8">
            {[["Service business", ["Cleanliness", "Waiting & scheduling", "Staff & attitude", "Price & promos", "Results & effects", "Facilities"]],
              ["Software or app", ["Bugs & errors", "Performance", "Usability", "Billing", "Support", "Features"]],
              ["Restaurant or café", ["Food & drinks", "Service", "Cleanliness", "Price", "Waiting", "Ambience"]]].map(([name, chips]) => (
              <div key={name as string} className="rounded-2xl bg-white p-4 shadow-md shadow-indigo-900/5">
                <div className="mb-2 text-sm font-semibold">{name as string}</div>
                <div className="flex flex-wrap gap-2">{(chips as string[]).map((c) => <span key={c} className="rounded-full bg-brand-soft px-3 py-1 text-sm text-brand">{c}</span>)}</div>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      <section id="workflow" className="mx-auto max-w-6xl px-6 pb-24">
        <Reveal className="grid items-center gap-10 rounded-[2rem] border border-line bg-white p-8 md:p-12 lg:grid-cols-2">
          <div>
            <div className={eyebrow}>Teamwork</div>
            <h2 className={h2}>No review gets forgotten.</h2>
            <p className="mt-4 max-w-md text-muted">Give every review an owner and a status, add internal notes, control access by role and keep a full audit trail, so your team always knows what has been handled.</p>
          </div>
          <StatusDiagram />
        </Reveal>
      </section>

      <section id="pricing" className="mesh-soft">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal className="mx-auto max-w-2xl text-center">
            <div className={eyebrow}>Pricing</div>
            <h2 className={h2}>AI in every plan. One flat price.</h2>
            <p className="mt-3 text-muted">One flat monthly price per workspace, with unlimited team members on paid plans. No contract and no per-seat or per-location fees.</p>
          </Reveal>
          <Reveal className="mt-12 overflow-x-auto rounded-3xl bg-white p-4 shadow-xl shadow-indigo-900/5 md:p-8">
            <table className="w-full min-w-[640px] text-left">
              <thead className="text-sm text-muted"><tr className="border-b border-line"><th className="py-3 pr-4 font-medium">Plan</th><th className="pr-4 font-medium">Price</th><th className="pr-4 font-medium">AI-analyzed reviews a month</th><th className="pr-4 font-medium">Best for</th><th className="font-medium">Also includes</th></tr></thead>
              <tbody>
                {PLANS.map((x) => (
                  <tr key={x.n} className="border-b border-line align-baseline last:border-0">
                    <td className="py-4 pr-4 font-display text-lg font-semibold">{x.n}</td>
                    <td className="pr-4 text-lg font-semibold">{x.p}</td>
                    <td className="pr-4 text-lg">{x.vol}</td>
                    <td className="pr-4 text-[15px]">{x.best}</td>
                    <td className="py-4 text-[15px] text-muted">{x.more}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>
          <p className="mt-6 text-center text-sm text-muted">Pay yearly and save 20%: Starter $67, Pro $163, Business $451 per year.</p>
          <div className="mt-4 text-center"><Link href="/signup" className={primary}>Start free</Link></div>
          <h3 className="mt-10 text-xl font-bold">Cashier, bookings and customers, included in every plan</h3>
          <p className="mt-1 text-sm text-muted">Monthly numbers reset on the 1st. Nothing you record is deleted, and the till never stops selling.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead><tr className="border-b border-line text-xs text-muted"><th className="py-2 pr-4">Limit</th>{["Free", "Starter", "Pro", "Business"].map((h) => <th key={h} className="pr-4">{h}</th>)}</tr></thead>
              <tbody>
                {(Object.keys(BIZ_LABEL) as BizKind[]).map((kind) => (
                  <tr key={kind} className="border-b border-line last:border-0"><td className="py-3 pr-4 font-semibold">{BIZ_LABEL[kind]}</td>{(["trial", "starter", "pro", "business"] as const).map((p) => <td key={p} className="pr-4">{BIZ_LIMITS[p][kind].toLocaleString("en-US")}</td>)}</tr>
                ))}
                {PAID_ROWS.map(([label, ...cells]) => (
                  <tr key={label} className="border-b border-line last:border-0"><td className="py-3 pr-4 font-semibold">{label}</td>{cells.map((c, i) => <td key={i} className="pr-4">{c}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>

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
          <h2 className="mx-auto max-w-2xl text-4xl font-bold leading-[1.1] md:text-5xl">Find out which customer needs you today.</h2>
          <p className="mx-auto mt-4 max-w-md text-muted">Let AI read your first 100 reviews every month for free. No card, no contract.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/signup" className={primary}>Start free</Link><Link href="/#decisions" className={ghost}>See how it works</Link></div>
        </Reveal>
      </section>

      <footer className="bg-[var(--ink)] text-white/70">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div><span className="text-white"><Logo size={26} /></span><p className="mt-4 max-w-xs text-sm">Know which customer needs you, and what to say. AI review assistant, cashier and bookings for small businesses.</p></div>
          {Object.entries(FOOT).map(([h, items]) => (
            <div key={h}><div className="text-sm font-semibold text-white">{h}</div>
              <ul className="mt-3 space-y-2 text-sm">{items.map(([t, u]) => <li key={t}>{u.startsWith("http") || u.startsWith("mailto") ? <a href={u} className="hover:text-white">{t}</a> : <Link href={u} className="hover:text-white">{t}</Link>}</li>)}</ul></div>
          ))}
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">© {new Date().getFullYear()} Feedbaq. All rights reserved.</div>
      </footer>
    </>
  );
}
