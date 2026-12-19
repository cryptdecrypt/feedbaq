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
  { n: "Free", p: "$0", vol: "200", best: "Trying it on your own reviews", more: "No card needed. Resets every month." },
  { n: "Starter", p: "$7/mo", vol: "2,000", best: "One location or a small team", more: "Unlimited team members, custom topics, CSV export" },
  { n: "Pro", p: "$17/mo", vol: "15,000", best: "Growing teams that reply at scale", more: "AI reply drafts in 7+ languages, audit log" },
  { n: "Business", p: "$47/mo", vol: "50,000", best: "Multi-brand and high volume", more: "Priority support, guided onboarding" },
  { n: "Self-host", p: "Free", vol: "Unlimited", best: "Teams that want full control", more: "Run it yourself with Docker. Open source." },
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
              Feedbaq reads every customer review and assigns one clear action: escalate, reply, thank or ignore.
              Your team stops sorting and starts responding, at a fraction of the cost of enterprise review platforms.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/signup" className={primary}>Start free</Link>
              <Link href="/inbox" className="link text-[15px] font-medium">Try the demo</Link>
            </div>
            <p className="mt-5 text-sm text-muted">200 decisions free every month. Paid plans from $7. No contract.</p>
          </div>
          <TriageBoard />
        </section>

        <section className="border-y border-line">
          <p className="mx-auto max-w-6xl px-6 py-6 text-[15px] text-muted">
            Validated on 525 labeled reviews across 7 languages, ranking positive above negative feedback 98% of the time.
            Every score behind a decision is visible and exportable. <Link href="/benchmark" className="link text-foreground">Read the benchmark</Link>.
          </p>
        </section>

        <section id="decisions" className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="max-w-xl text-4xl font-bold leading-tight">One review. One decision. No triage.</h2>
          <p className="mt-3 max-w-xl text-muted">Dashboards describe what happened. Feedbaq tells your team what to do next, so urgent customers are reached first and nothing slips through.</p>
          <div className="mt-10 border-t border-line">
            {KEY.map((k) => (
              <div key={k.d} className="grid items-center gap-x-8 gap-y-1 border-b border-line py-5 md:grid-cols-[170px_1fr_1fr]">
                <div className="flex items-center gap-3"><span className={`h-8 w-1.5 rounded-full ${DECISION_META[k.d].bar}`} /><span className="font-display text-lg font-semibold">{DECISION_META[k.d].label}</span></div>
                <p className="text-[15px]">{k.when}</p>
                <p className="text-[15px] italic text-muted">“{k.quote}”</p>
              </div>
            ))}
          </div>
          <p className="mt-5 max-w-xl text-sm text-muted">Confident calls are automated. When a review sits close to a decision boundary, Feedbaq marks it with a “?” so a person can take a quick second look.</p>
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[1fr_1.4fr]">
            <h2 className="text-4xl font-bold leading-tight">Purpose-built for classification.</h2>
            <div className="divide-y divide-line">
              {[
                ["Consistent.", "The same review always produces the same scores. Sentiment, urgency and churn risk are measured values, not free-form text that varies from run to run."],
                ["Efficient at scale.", "Engineered for volume, so results stay fast as your review count grows. Pricing is flat per workspace, with no per-seat or per-location fees."],
                ["Auditable.", "Every decision traces back to visible scores you can filter, export and review. Borderline cases are flagged, never hidden."],
              ].map(([t, d]) => (
                <p key={t} className="py-5 first:pt-0 last:pb-0 leading-relaxed"><b className="font-semibold">{t}</b> <span className="text-muted">{d}</span></p>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-4xl font-bold leading-tight">From raw reviews to prioritized action.</h2>
          <p className="mt-3 max-w-xl text-muted">Bring in reviews from a CSV, Trustpilot or Play Store export, or pull them directly from the App Store. Live in minutes, with no integration project.</p>
          <div className="mt-8"><FlowDiagram /></div>
        </section>

        <section id="topics" className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 lg:grid-cols-2">
            <div>
              <h2 className="text-4xl font-bold leading-tight">Your business. Your categories.</h2>
              <p className="mt-3 max-w-md text-muted">
                Every business measures quality differently. Start from a template for services, software or restaurants, or define your own topics,
                then reclassify your entire history in one click.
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
              <h2 className="text-4xl font-bold leading-tight">Accountability, built in.</h2>
              <p className="mt-3 max-w-md text-muted">Give every review an owner and a status, add internal notes, control access by role and keep a full audit trail, so your team always knows what has been handled.</p>
            </div>
            <StatusDiagram />
          </div>
        </section>

        <section id="pricing" className="border-y border-line bg-white">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="max-w-2xl text-4xl font-bold leading-tight">Enterprise-grade decisions. Startup-friendly pricing.</h2>
            <p className="mt-3 max-w-xl text-muted">One flat monthly price per workspace, with unlimited team members. No contract and no per-seat or per-location fees. A decision is one classified review.</p>
            <div className="mt-10 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left">
                <thead className="text-sm text-muted"><tr className="border-b border-line"><th className="py-3 pr-4 font-medium">Plan</th><th className="pr-4 font-medium">Price</th><th className="pr-4 font-medium">Decisions a month</th><th className="pr-4 font-medium">Best for</th><th className="font-medium">Also includes</th></tr></thead>
                <tbody>
                  {PLANS.map((x) => (
                    <tr key={x.n} className="border-b border-line align-baseline">
                      <td className="py-4 pr-4 font-display text-lg font-semibold">{x.n}</td>
                      <td className="pr-4 text-lg">{x.p}</td>
                      <td className="pr-4 text-lg">{x.vol}</td>
                      <td className="pr-4 text-[15px]">{x.best}</td>
                      <td className="py-4 text-[15px] text-muted">{x.more}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-8"><Link href="/signup" className={primary}>Start free</Link></div>

            <div className="mt-16 grid gap-8 border-t border-line pt-10 md:grid-cols-3">
              {[
                ["Start free, stay free", "200 decisions every month at no cost, with no card and no expiry. Import your own reviews and judge the results before you spend anything."],
                ["Launch offer: LAUNCH500", "500 bonus decisions for each of the first 200 workspaces. Enter the code at sign-up or in Billing."],
                ["Refer and earn", "When a colleague classifies their first review, you both receive 200 bonus decisions, for up to 10 referrals."],
              ].map(([t, d]) => (
                <div key={t}><h3 className="text-lg font-semibold">{t}</h3><p className="mt-1 text-[15px] text-muted">{d}</p></div>
              ))}
            </div>

            <div className="mt-16">
              <h3 className="text-2xl font-bold">Why Feedbaq costs less</h3>
              <p className="mt-2 max-w-2xl text-[15px] text-muted">Most review platforms bill per location or per seat, so costs rise as your team grows. Feedbaq focuses on one outcome, a clear decision for every review, and prices per workspace.</p>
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
          <h2 className="text-4xl font-bold leading-tight">Frequently asked questions</h2>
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
            <h2 className="max-w-xl text-4xl font-bold leading-tight">Turn your reviews into decisions today.</h2>
            <Link href="/signup" className={`${btn} bg-white text-brand hover:bg-slate-100`}>Start free</Link>
          </div>
        </section>
      </main>

      <footer className="py-10 text-sm text-muted">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 sm:flex-row sm:items-center sm:justify-between">
          <div><Logo size={22} /><p className="mt-2">Every review, decided. Review intelligence for teams that act on feedback.</p></div>
          <p><Link href="/legal/privacy" className={link}>Privacy</Link> · <Link href="/legal/terms" className={link}>Terms</Link> · <Link href="/legal/refunds" className={link}>Refunds</Link> · <a href="mailto:support@feedbaq.my.id" className={link}>support@feedbaq.my.id</a></p>
        </div>
      </footer>
    </>
  );
}
