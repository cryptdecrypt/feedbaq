import Link from "next/link";
import { FlowDiagram } from "@/components/FlowDiagram";
import { Logo } from "@/components/Logo";
import { SiteHeader } from "@/components/SiteHeader";
import { StatusDiagram } from "@/components/StatusDiagram";
import { TriageBoard } from "@/components/TriageBoard";
import { DECISION_META, type Decision } from "@/lib/decision";
import FAQ from "@/lib/faq";

const btn = "inline-flex items-center justify-center rounded-lg px-5 py-3 text-[15px] font-semibold transition";
const primary = `${btn} bg-brand text-white hover:bg-brand-dark`;

const KEY: { d: Decision; when: string; quote: string }[] = [
  { d: "escalate", when: "Serious, or about to leave. An owner acts today.", quote: "Allergic reaction after the treatment. I want a refund." },
  { d: "reply", when: "A real problem or a question. Comes with an AI-drafted answer to start from.", quote: "Booked for 9:00, seen at 10:30, no update." },
  { d: "idea", when: "A suggestion worth tracking, kept out of the complaint queue.", quote: "Would love online booking and Sunday hours." },
  { d: "thank", when: "Praise. Say thanks, or share it with the team.", quote: "Friendly therapist, comfortable place. Will be back." },
  { d: "none", when: "Neutral or minor. Nothing to do, so no time lost.", quote: "Okay, nothing special." },
  { d: "ignore", when: "Spam or unrelated. Out of your way.", quote: "Buy cheap followers now!!" },
];

const PLANS = [
  { n: "Free", p: "$0", vol: "200", per: "free", more: "No card. Resets every month." },
  { n: "Starter", p: "$9/mo", vol: "1,000", per: "under 1¢", more: "Unlimited team members, custom topics, CSV export" },
  { n: "Pro", p: "$19/mo", vol: "10,000", per: "about 0.2¢", more: "AI reply drafts in 7+ languages, audit log" },
  { n: "Business", p: "$49/mo", vol: "50,000", per: "about 0.1¢", more: "Priority support, guided onboarding" },
  { n: "Self-host", p: "Free", vol: "Unlimited", per: "your own API cost", more: "Run it yourself with Docker. Open source." },
];

const COMPARE = [
  ["Podium", "Per business, sales-led", "Core $399/mo, Pro $599/mo"],
  ["Birdeye", "Per location", "Shown only after you enter a business email"],
  ["ReviewTrackers", "Per location", "Not public: call sales"],
  ["Trustpilot", "Per domain, quote-based", "From about $259/mo"],
  ["Reputation", "Per location", "From about $80/mo"],
  ["Grade.us", "Per seat", "From $25 to $110/seat"],
  ["Feedbaq", "Per workspace, unlimited seats", "From $9/mo, free tier included"],
];

const link = "hover:text-foreground";

export default function Landing() {
  return (
    <>
      <SiteHeader />

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-16 pt-14 lg:grid-cols-[1fr_1.05fr] lg:pt-20">
          <div>
            <h1 className="text-[clamp(2.75rem,7vw,5.25rem)] font-bold leading-[0.95]">Every review, decided.</h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
              Feedbaq reads each customer review and tells you what to do with it: escalate, reply, thank or ignore.
              A model built only for classification does the work, so it is fast, consistent and costs a cent or less per review.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/signup" className={primary}>Start free</Link>
              <Link href="/inbox" className="link text-[15px] font-medium">Try the demo</Link>
            </div>
            <p className="mt-5 text-sm text-muted">200 decisions free every month. Paid plans from $9. No contract.</p>
          </div>
          <TriageBoard />
        </section>

        <section className="border-y border-line">
          <p className="mx-auto max-w-6xl px-6 py-6 text-[15px] text-muted">
            Tested on 525 labeled reviews in 7 languages: positive ranks above negative 98% of the time.
            Every score behind a decision is visible and exportable. <Link href="/benchmark" className="link text-foreground">Read the benchmark</Link>.
          </p>
        </section>

        <section id="decisions" className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="max-w-xl text-4xl font-bold leading-tight">One review, one decision.</h2>
          <p className="mt-3 max-w-xl text-muted">Charts tell you what happened. Your team needs to know what to do next, so every review gets exactly one recommended action.</p>
          <div className="mt-10 border-t border-line">
            {KEY.map((k) => (
              <div key={k.d} className="grid items-center gap-x-8 gap-y-1 border-b border-line py-5 md:grid-cols-[170px_1fr_1fr]">
                <div className="flex items-center gap-3"><span className={`h-8 w-1.5 rounded-full ${DECISION_META[k.d].bar}`} /><span className="font-display text-lg font-semibold">{DECISION_META[k.d].label}</span></div>
                <p className="text-[15px]">{k.when}</p>
                <p className="text-[15px] italic text-muted">“{k.quote}”</p>
              </div>
            ))}
          </div>
          <p className="mt-5 max-w-xl text-sm text-muted">When the model is close to a boundary, the review gets a “?” so a person double-checks it. It tells you when it is unsure instead of guessing.</p>
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[1fr_1.4fr]">
            <h2 className="text-4xl font-bold leading-tight">A classifier, not a chatbot.</h2>
            <div className="divide-y divide-line">
              {[
                ["Consistent.", "The same review gets the same scores every time: numbers for sentiment, urgency and churn risk, not paragraphs that change on each run."],
                ["Cheap at volume.", "Built to score thousands of reviews, so pricing runs from under a cent per review on Starter to about a tenth of a cent on Business, with no per-seat or per-location fees."],
                ["Auditable.", "Every decision comes from visible scores you can filter, export and check. Low-confidence calls are flagged, and nothing is hidden or held back."],
              ].map(([t, d]) => (
                <p key={t} className="py-5 first:pt-0 last:pb-0 leading-relaxed"><b className="font-semibold">{t}</b> <span className="text-muted">{d}</span></p>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-4xl font-bold leading-tight">From a pile of reviews to decisions.</h2>
          <p className="mt-3 max-w-xl text-muted">Import a CSV or Trustpilot, Play Store and App Store exports, or pull from the App Store. No setup.</p>
          <div className="mt-8"><FlowDiagram /></div>
        </section>

        <section id="topics" className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 lg:grid-cols-2">
            <div>
              <h2 className="text-4xl font-bold leading-tight">Topics you define.</h2>
              <p className="mt-3 max-w-md text-muted">
                A salon cares about cleanliness and waiting time. An app cares about bugs and billing. Pick a template or write your own topics
                with a short description, then reclassify every review.
              </p>
            </div>
            <div className="space-y-5">
              {[
                ["Service business", ["Cleanliness", "Waiting & scheduling", "Staff & attitude", "Price & promos", "Results & effects", "Facilities"]],
                ["Software or app", ["Bugs & errors", "Performance", "Usability", "Billing", "Support", "Features"]],
                ["Restaurant or café", ["Food & drinks", "Service", "Cleanliness", "Price", "Waiting", "Ambience"]],
              ].map(([name, chips]) => (
                <div key={name as string}>
                  <div className="mb-2 text-sm font-medium">{name as string}</div>
                  <div className="flex flex-wrap gap-2">{(chips as string[]).map((c) => <span key={c} className="rounded-md border border-line bg-background px-2.5 py-1 text-sm">{c}</span>)}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="workflow" className="mx-auto max-w-6xl px-6 py-20">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-4xl font-bold leading-tight">Nothing slips through.</h2>
              <p className="mt-3 max-w-md text-muted">Every review has a status and an owner, plus internal notes, roles and an audit log. Your team knows what has been handled and what has not.</p>
            </div>
            <StatusDiagram />
          </div>
        </section>

        <section id="pricing" className="border-y border-line bg-white">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="max-w-2xl text-4xl font-bold leading-tight">Priced per workspace. Not per seat, not per location.</h2>
            <p className="mt-3 max-w-xl text-muted">One flat monthly price with unlimited team members. No contract, cancel anytime. A decision is one classified review.</p>
            <div className="mt-10 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left">
                <thead className="text-sm text-muted"><tr className="border-b border-line"><th className="py-3 pr-4 font-medium">Plan</th><th className="pr-4 font-medium">Price</th><th className="pr-4 font-medium">Decisions a month</th><th className="pr-4 font-medium">Cost per decision</th><th className="font-medium">Also includes</th></tr></thead>
                <tbody>
                  {PLANS.map((x) => (
                    <tr key={x.n} className="border-b border-line align-baseline">
                      <td className="py-4 pr-4 font-display text-lg font-semibold">{x.n}</td>
                      <td className="pr-4 text-lg">{x.p}</td>
                      <td className="pr-4 text-lg">{x.vol}</td>
                      <td className="pr-4 font-display text-xl font-bold">{x.per}</td>
                      <td className="py-4 text-[15px] text-muted">{x.more}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-6 max-w-2xl text-[15px] text-muted">Paying from Indonesia? Pay in rupiah with QRIS, e-wallet, bank transfer (virtual account), or a credit or debit card: from Rp65.000 a month, or pay 10 months and get 12. Cards from anywhere are billed in US dollars.</p>
            <div className="mt-6"><Link href="/signup" className={primary}>Start free</Link></div>

            <div className="mt-16 grid gap-8 border-t border-line pt-10 md:grid-cols-3">
              {[
                ["Free every month", "200 decisions a month, forever. Not a 14-day trial: import a CSV and see real decisions before you decide anything."],
                ["Launch code LAUNCH500", "500 bonus decisions, once, for the first 200 workspaces. Enter it at sign-up or in Billing."],
                ["Invite a friend", "When your friend classifies their first review, you each get 200 bonus decisions (up to 10 invites)."],
              ].map(([t, d]) => (
                <div key={t}><h3 className="text-lg font-semibold">{t}</h3><p className="mt-1 text-[15px] text-muted">{d}</p></div>
              ))}
            </div>

            <div className="mt-16">
              <h3 className="text-2xl font-bold">Why it costs less</h3>
              <p className="mt-2 max-w-2xl text-[15px] text-muted">Most review platforms bill per location or per seat, so the price grows with your team. Feedbaq focuses on one job, deciding what to do with each review, and bills per workspace.</p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[15px]">
                  <thead className="text-sm text-muted"><tr className="border-b border-line"><th className="py-3 pr-4 font-medium">Platform</th><th className="pr-4 font-medium">How they charge</th><th className="font-medium">Public list price</th></tr></thead>
                  <tbody>
                    {COMPARE.map((r) => (
                      <tr key={r[0]} className={`border-b border-line ${r[0] === "Feedbaq" ? "font-semibold" : ""}`}>
                        <td className="py-3 pr-4">{r[0]}</td><td className="pr-4 text-muted">{r[1]}</td><td>{r[2]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 max-w-2xl text-xs text-muted">Podium, Birdeye and ReviewTrackers are as shown on their own pricing pages in December 2026. The others are public list prices reported by third-party sources and may have changed. Their products also include features Feedbaq does not, such as review requests and listings management.</p>
            </div>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl px-6 py-20">
          <h2 className="text-4xl font-bold leading-tight">Questions</h2>
          <div className="mt-8 divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {q}<span className="text-xl leading-none text-muted transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="border-t border-line bg-brand text-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 py-16 md:flex-row md:items-center md:justify-between">
            <h2 className="max-w-xl text-4xl font-bold leading-tight">See what your reviews are telling you to do.</h2>
            <Link href="/signup" className={`${btn} bg-white text-brand hover:bg-slate-100`}>Start free</Link>
          </div>
        </section>
      </main>

      <footer className="py-10 text-sm text-muted">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 sm:flex-row sm:items-center sm:justify-between">
          <div><Logo size={22} /><p className="mt-2">Every review, decided. Simple, transparent classification for customer reviews.</p></div>
          <p><Link href="/legal/privacy" className={link}>Privacy</Link> · <Link href="/legal/terms" className={link}>Terms</Link> · <Link href="/legal/refunds" className={link}>Refunds</Link> · <a href="mailto:support@feedbaq.my.id" className={link}>support@feedbaq.my.id</a></p>
        </div>
      </footer>
    </>
  );
}
