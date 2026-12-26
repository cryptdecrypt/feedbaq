import { BIZ_LABEL, BIZ_LIMITS, type BizKind } from "@/lib/plan-limits";
import Link from "next/link";
import { FlowDiagram } from "@/components/FlowDiagram";
import { Logo } from "@/components/Logo";
import { InsightsPanel, ProductPreviews, ReviewFan } from "@/components/ProductPreviews";
import { ProductShowcase } from "@/components/ProductShowcase";
import { Reveal } from "@/components/Reveal";
import { SiteHeader } from "@/components/SiteHeader";
import { Sticker } from "@/components/Sticker";
import { StatusDiagram } from "@/components/StatusDiagram";
import { TriageBoard } from "@/components/TriageBoard";
import { DECISION_META, type Decision } from "@/lib/decision";
import FAQ from "@/lib/faq";

const btn = "inline-flex items-center justify-center rounded-full px-6 py-3 text-[15px] font-semibold transition";
const primary = `${btn} bg-brand text-white shadow-lg shadow-indigo-600/25 hover:bg-brand-dark`;
const ghost = `${btn} border border-foreground/20 bg-white text-foreground hover:border-foreground/50`;
const eyebrow = "text-sm font-semibold text-brand";
const h2 = "mt-2 text-4xl font-bold leading-[1.1] md:text-5xl";

const KEY: { d: Decision; when: string; quote: string }[] = [
  { d: "escalate", when: "Serious, or about to leave. An owner acts today.", quote: "Allergic reaction after the treatment. I want a refund." },
  { d: "reply", when: "A real problem or a question. Comes with an AI-drafted answer to start from.", quote: "Booked for 9:00, seen at 10:30, no update." },
  { d: "idea", when: "A suggestion worth tracking, kept out of the complaint queue.", quote: "Would love online booking and Sunday hours." },
  { d: "thank", when: "Praise. Say thanks, or share it with the team.", quote: "Friendly therapist, comfortable place. Will be back." },
  { d: "none", when: "Neutral or minor. Nothing to do, so no time lost.", quote: "Okay, nothing special." },
  { d: "ignore", when: "Spam or unrelated. Out of your way.", quote: "Buy cheap followers now!!" },
];

const PLANS = [
  { n: "Free", p: "$0", vol: "200", best: "Trying it on your own reviews", more: "2 sources, daily sync, 10 AI reply drafts. No card needed." },
  { n: "Starter", p: "$7/mo", vol: "2,000", best: "One location or a small team", more: "Hourly sync, 100 AI reply drafts, unlimited team members" },
  { n: "Pro", p: "$17/mo", vol: "15,000", best: "Growing teams that reply at scale", more: "1,000 AI reply drafts a month in 7+ languages" },
  { n: "Business", p: "$47/mo", vol: "50,000", best: "Multi-brand and high volume", more: "5,000 AI reply drafts, priority support, guided onboarding" },
];

const COMPARE = [
  ["Podium", "Per business, sales-led", "Core $399/mo, Pro $599/mo"],
  ["Birdeye", "Per location", "Shown only after you enter a business email"],
  ["ReviewTrackers", "Per location", "Not public: call sales"],
  ["Trustpilot", "Per domain, quote-based", "From about $259/mo"],
  ["Reputation", "Per location", "From about $80/mo"],
  ["Grade.us", "Per seat", "From $25 to $110/seat"],
  ["Feedbaq", "Per workspace, unlimited seats", "From $7/mo, free tier included"],
];


const STATS = [
  { n: "6", l: "clear actions, so your team knows what to do with every review", g: "from-indigo-500 to-violet-600" },
  { n: "7+", l: "languages for your customers, including Indonesian and English", g: "from-sky-500 to-indigo-600" },
  { n: "200", l: "free decisions every month, with no card and no expiry", g: "from-emerald-500 to-teal-600" },
];

const FOOT = {
  Product: [["For your shop", "/#business"], ["Products", "/#products"], ["How it decides", "/#decisions"], ["Pricing", "/#pricing"], ["Sign in", "/login"]],
  Resources: [["FAQ", "/#faq"], ["Support", "mailto:support@feedbaq.my.id"]],
  Legal: [["Privacy", "/legal/privacy"], ["Terms", "/legal/terms"], ["Refunds", "/legal/refunds"]],
};

export default function Landing() {
  return (
    <>
      <div className="mesh">
        <SiteHeader />
        <main>
          <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-12 lg:grid-cols-[1fr_1.1fr] lg:pt-16">
            <div>
              <Link href="/#pricing" className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 p-1 pr-4 text-sm shadow-sm">
                <span className="rounded-full bg-brand-soft px-3 py-1 font-semibold text-brand">Free to start</span>
                <span className="text-muted">200 decisions every month →</span>
              </Link>
              <h1 className="mt-6 text-[clamp(2.9rem,7vw,5.4rem)] font-bold leading-[0.95]">Every review,<br />decided.</h1>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
                Connect your review sources once. Feedbaq pulls new reviews on a schedule, assigns each one a clear action
                (escalate, reply, thank or ignore) and alerts your team the moment something needs them.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/signup" className={primary}>Start free</Link>
                <Link href="/#decisions" className={ghost}>See how it decides</Link>
              </div>
              <p className="mt-5 text-sm text-muted">Paid plans from $7 a month. No contract, cancel any time.</p>
            </div>
            <div className="relative">
              <Sticker className="-top-8 left-6 z-20" arrow="down-left">Sorted by priority</Sticker>
              <div className="rounded-[2rem] bg-gradient-to-br from-indigo-200/60 via-white/40 to-sky-200/60 p-3 sm:p-5">
                <TriageBoard />
              </div>
              <Sticker className="-bottom-5 right-6 z-20" arrow="none">Click a row to see why</Sticker>
            </div>
          </section>
        </main>
      </div>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <Reveal className="grid gap-4 md:grid-cols-[1fr_2.4fr] md:items-center md:gap-10">
          <div>
            <div className={eyebrow}>Why teams upgrade</div>
            <h2 className="mt-2 text-2xl font-bold leading-tight">Answer the right customer first.</h2>
            <p className="mt-2 text-muted">Start free. Upgrade when your reviews grow and you want hourly sync and more reply drafts.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {STATS.map((s) => (
              <div key={s.n} className={`rounded-3xl bg-gradient-to-br ${s.g} p-6 text-white shadow-xl shadow-indigo-900/10`}>
                <div className="font-display text-5xl font-bold">{s.n}</div>
                <p className="mt-2 text-sm leading-snug text-white/85">{s.l}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      <section id="business" className="mx-auto max-w-6xl px-6 py-16">
        <Reveal>
          <div className={eyebrow}>For shops, salons and cafés</div>
          <h2 className={h2}>The till that brings customers back.</h2>
          <p className="mt-3 max-w-2xl text-muted">Take the booking, charge it, send the receipt on WhatsApp with a review link, and see who needs a follow-up. One place, from the free plan up.</p>
        </Reveal>
        <Reveal>
          <div className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {[["Cashier", "Cash, QRIS, transfer, card and pay-later. Barcode scanning, saved orders, tax and service charge."],
              ["Cash drawer", "Open a shift, note money in and out, count at closing and see at once if it matches."],
              ["Customers and credit", "Purchase history per customer, unpaid balances and part payments."],
              ["Bookings", "Customers book from your link within your opening hours. Charge the booking in one tap."],
              ["Reports", "Sales, expenses, estimated profit, best sellers, low stock and sales by staff member."],
              ["Reviews after every visit", "Each receipt invites a review. Unhappy ones surface first, so you can make it right."]].map(([t, d]) => (
              <div key={t} className="border-l-2 border-brand pl-4"><h3 className="font-bold">{t}</h3><p className="mt-1 text-sm text-muted">{d}</p></div>
            ))}
          </div>
          <div className="mt-8"><Link href="/signup" className={primary}>Start free</Link></div>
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
          <p className="mt-3 text-muted">Set how often Feedbaq checks each source: every hour, every day or every week. Pulled reviews are decided automatically and escalations are sent to Slack or Discord.</p>
        </Reveal>
        <Reveal className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl bg-white p-6 shadow-md shadow-indigo-900/5">
            <div className="text-sm font-semibold text-green-700">Available today</div>
            <ul className="mt-3 space-y-3 text-[15px]">
              {[["Google Form or Sheet", "Collect reviews with a Google Form or Sheet. We read the published CSV link every hour, day or week."], ["API", "Push reviews from your booking tool, store or website."], ["App Store, Google Play and Trustpilot (beta)", "Connect with your own API key or service account."], ["File upload", "Trustpilot, Google Play and any other CSV export."], ["Slack and Discord alerts", "Escalations reach your team in seconds."]].map(([t, d]) => (
                <li key={t}><b>{t}.</b> <span className="text-muted">{d}</span></li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl bg-white p-6 shadow-md shadow-indigo-900/5">
            <div className="text-sm font-semibold text-slate-600">Reviews somewhere else?</div>
            <p className="mt-3 text-[15px] text-muted">Export them as a CSV and upload once, or push them from your own system with the API. They get the same decision, the same alert and the same reply draft as any connected source.</p>
          </div>
        </Reveal>
      </section>

      <section id="decisions" className="mx-auto max-w-6xl px-6 py-20">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className={eyebrow}>Decisions, not dashboards</div>
          <h2 className={h2}>One review. One decision. No triage.</h2>
          <p className="mt-3 text-muted">Dashboards describe what happened. Feedbaq tells your team what to do next, so urgent customers are reached first and nothing slips through.</p>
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
          <p className="mt-5 text-center text-sm text-muted">Confident calls are automated. When a review sits close to a decision boundary, Feedbaq marks it with a “?” so a person can take a quick second look.</p>
        </Reveal>
      </section>

      <section className="dark-glow text-white">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal className="mx-auto max-w-2xl text-center">
            <div className="text-sm font-semibold text-cyan-300">Built to save your team time</div>
            <h2 className="mt-2 text-4xl font-bold leading-[1.1] md:text-5xl">Less sorting. More customers kept.</h2>
            <p className="mt-3 text-white/70">Every decision traces back to visible scores, so you can trust it, filter it and export it.</p>
            <p className="mx-auto mt-5 max-w-xl rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm text-white/80">Upgrade to Pro for 15,000 decisions and 1,000 AI reply drafts a month, so unhappy customers hear from you while there is still time to win them back. <Link href="/#pricing" className="font-semibold text-white underline">See plans</Link></p>
          </Reveal>
          <Reveal className="mt-12"><InsightsPanel /></Reveal>
          <Reveal className="mx-auto mt-14 grid max-w-5xl gap-8 md:grid-cols-3">
            {[["Consistent", "The same review always produces the same scores. Your whole team sees the same priority, so nobody argues about what comes first."],
              ["Grows with you", "Move up a plan as your reviews grow. Pricing is flat per workspace, with no per-seat or per-location fees."],
              ["Auditable", "Every decision traces back to visible scores you can filter, export and review. Borderline cases are flagged, never hidden."]].map(([t, d]) => (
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
            <h2 className={h2}>Accountability, built in.</h2>
            <p className="mt-4 max-w-md text-muted">Give every review an owner and a status, add internal notes, control access by role and keep a full audit trail, so your team always knows what has been handled.</p>
          </div>
          <StatusDiagram />
        </Reveal>
      </section>

      <section id="pricing" className="mesh-soft">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal className="mx-auto max-w-2xl text-center">
            <div className={eyebrow}>Pricing</div>
            <h2 className={h2}>Enterprise-grade decisions. Startup-friendly pricing.</h2>
            <p className="mt-3 text-muted">One flat monthly price per workspace, with unlimited team members. No contract and no per-seat or per-location fees. A decision is one classified review.</p>
          </Reveal>
          <Reveal className="mt-12 overflow-x-auto rounded-3xl bg-white p-4 shadow-xl shadow-indigo-900/5 md:p-8">
            <table className="w-full min-w-[640px] text-left">
              <thead className="text-sm text-muted"><tr className="border-b border-line"><th className="py-3 pr-4 font-medium">Plan</th><th className="pr-4 font-medium">Price</th><th className="pr-4 font-medium">Decisions a month</th><th className="pr-4 font-medium">Best for</th><th className="font-medium">Also includes</th></tr></thead>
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
          <p className="mt-1 text-sm text-muted">Monthly numbers reset on the 1st. Your records stay readable and nothing expires.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead><tr className="border-b border-line text-xs text-muted"><th className="py-2 pr-4">Limit</th>{["Free", "Starter", "Pro", "Business"].map((h) => <th key={h} className="pr-4">{h}</th>)}</tr></thead>
              <tbody>
                {(Object.keys(BIZ_LABEL) as BizKind[]).map((kind) => (
                  <tr key={kind} className="border-b border-line last:border-0"><td className="py-3 pr-4 font-semibold">{BIZ_LABEL[kind]}</td>{(["trial", "starter", "pro", "business"] as const).map((p) => <td key={p} className="pr-4">{BIZ_LIMITS[p][kind].toLocaleString("en-US")}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>

          <Reveal className="mt-16 grid gap-5 md:grid-cols-3">
            {[["Start free, stay free", "200 decisions every month at no cost, with no card and no expiry. Import your own reviews and judge the results before you spend anything."],
              ["Launch offer: LAUNCH500", "500 bonus decisions for each of the first 200 workspaces. Enter the code at sign-up or in Billing."],
              ["Refer and earn", "When a colleague classifies their first review, you both receive 200 bonus decisions, for up to 10 referrals."]].map(([t, d]) => (
              <div key={t} className="rounded-3xl bg-white p-6 shadow-md shadow-indigo-900/5"><h3 className="text-lg font-semibold">{t}</h3><p className="mt-2 text-[15px] text-muted">{d}</p></div>
            ))}
          </Reveal>

          <Reveal className="mt-20">
            <h3 className="text-2xl font-bold">Why Feedbaq costs less</h3>
            <p className="mt-2 max-w-2xl text-[15px] text-muted">Most review platforms bill per location or per seat, so costs rise as your team grows. Feedbaq focuses on one outcome, a clear decision for every review, and prices per workspace.</p>
            <div className="mt-5 overflow-x-auto rounded-3xl bg-white p-4 md:p-6">
              <table className="w-full min-w-[560px] text-left text-[15px]">
                <thead className="text-sm text-muted"><tr className="border-b border-line"><th className="py-3 pr-4 font-medium">Platform</th><th className="pr-4 font-medium">How they charge</th><th className="font-medium">Public list price</th></tr></thead>
                <tbody>
                  {COMPARE.map((r) => (
                    <tr key={r[0]} className={`border-b border-line last:border-0 ${r[0] === "Feedbaq" ? "font-semibold text-brand" : ""}`}>
                      <td className="py-3 pr-4">{r[0]}</td><td className="pr-4 text-muted">{r[1]}</td><td>{r[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 max-w-2xl text-xs text-muted">Podium, Birdeye and ReviewTrackers are as shown on their own pricing pages in December 2026. The others are public list prices reported by third-party sources and may have changed. Their products also include features Feedbaq does not, such as listings management.</p>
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
          <h2 className="mx-auto max-w-2xl text-4xl font-bold leading-[1.1] md:text-5xl">Turn your reviews into decisions today.</h2>
          <p className="mx-auto mt-4 max-w-md text-muted">Start with 200 free decisions every month. No card, no contract.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/signup" className={primary}>Start free</Link><Link href="/#decisions" className={ghost}>See how it decides</Link></div>
        </Reveal>
      </section>

      <footer className="bg-[var(--ink)] text-white/70">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div><span className="text-white"><Logo size={26} /></span><p className="mt-4 max-w-xs text-sm">Every review, decided. Review intelligence for teams that act on feedback.</p></div>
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
