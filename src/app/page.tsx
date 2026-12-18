import Link from "next/link";
import { DashboardMockup } from "@/components/DashboardMockup";
import { FlowDiagram } from "@/components/FlowDiagram";
import { Logo } from "@/components/Logo";
import { StatusDiagram } from "@/components/StatusDiagram";

const btn = "inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition";
const primary = `${btn} bg-brand text-white shadow-sm hover:bg-brand-dark`;
const secondary = `${btn} border border-line bg-white hover:border-brand hover:text-brand`;

const FAQ = [
  ["How accurate is the classification?", "We tested 525 labeled reviews in 7 languages: the sentiment score ranks positive above negative 98% of the time (AUC 0.98), and only 9 of 350 clear positive or negative reviews were flipped. Neutral, 3-star reviews are the hard class. See the benchmark page for the full numbers and limits."],
  ["Where does my review data go?", "Review text is stripped of emails, URLs, phone numbers, card numbers and tokens, then sent to the classification provider (Jev, hosted in the United States). Redaction reduces personal data but does not guarantee perfect anonymization, and the provider's retention policy is not yet clear to us. Avoid sending reviews that contain sensitive data."],
  ["Do you hide negative reviews?", "No. ReviewPilot never decides where customers write reviews and never holds back low ratings from public platforms. Every review is analyzed as it is."],
  ["Can I self-host it?", "Yes. One Docker Compose file runs the app and its database. You bring your own classification API key, so there is no subscription from us."],
  ["Which languages work?", "We tested Indonesian (including slang and abbreviations) and a few English reviews. Other languages are untested, so try a sample first."],
];

export default function Landing() {
  return (
    <>
      <div className="sticky top-3 z-50 px-4">
        <nav className="mx-auto flex max-w-5xl items-center justify-between rounded-full border border-line bg-white/80 px-5 py-2.5 shadow-sm backdrop-blur">
          <Logo />
          <div className="hidden gap-6 text-sm text-muted md:flex">
            <a href="#how" className="hover:text-foreground">How it works</a>
            <a href="#topics" className="hover:text-foreground">Topics</a>
            <a href="#workflow" className="hover:text-foreground">Workflow</a>
            <Link href="/benchmark" className="hover:text-foreground">Benchmark</Link>
            <a href="#pricing" className="hover:text-foreground">Pricing</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
          </div>
          <Link href="/inbox" className={`${btn} bg-brand px-4 py-1.5 text-white hover:bg-brand-dark`}>Try the demo</Link>
        </nav>
      </div>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-16 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <span className="inline-block rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">Review analysis by topic · Free to self-host</span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl">
              Turn thousands of reviews into a clear to-do list.
            </h1>
            <p className="mt-5 max-w-lg text-lg text-muted">
              ReviewPilot reads every review, scores sentiment and urgency per topic, and ranks what needs attention first.
              Every review is analyzed, none are hidden.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/inbox" className={primary}>Try the demo</Link>
              <a href="#how" className={secondary}>See how it works</a>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              <li>✓ No credit card</li><li>✓ Import a CSV in minutes</li><li>✓ Bring your own API key</li>
            </ul>
          </div>
          <DashboardMockup />
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-6 px-6 py-8 text-sm md:grid-cols-3">
            {[
              ["No review gating", "We never hold back low ratings from public platforms. Governance that follows platform rules."],
              ["PII redacted", "Emails, phone numbers, cards and tokens are removed automatically before text is analyzed."],
              ["Topics that fit your business", "Not generic categories. Define the aspects you want to track."],
            ].map(([t, d]) => (
              <div key={t}><div className="font-semibold">{t}</div><div className="mt-1 text-muted">{d}</div></div>
            ))}
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-3xl font-semibold tracking-tight">From a pile of reviews to priorities, in five steps</h2>
          <p className="mt-2 max-w-2xl text-muted">One flow, no complicated setup.</p>
          <div className="mt-8"><FlowDiagram /></div>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-20">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ["Understand", "Sentiment per topic shows where customers are happy and where they are let down. Example: waiting and scheduling scored 1.2 while every other topic scored 2.6–2.9."],
              ["Prioritize", "Urgency, churn risk and a 'needs a reply' flag order the queue. Serious complaints always sit above praise."],
              ["Follow up", "Status, owners, internal notes, roles and an audit log, so no complaint slips through."],
            ].map(([t, d], i) => (
              <div key={t} className="rounded-2xl border border-line bg-white p-6 shadow-sm">
                <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-sm font-semibold text-brand">{i + 1}</div>
                <h3 className="text-lg font-semibold">{t}</h3>
                <p className="mt-2 text-sm text-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="topics" className="bg-white">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-20 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">Topics you define yourself</h2>
              <p className="mt-3 text-muted">
                A salon cares about cleanliness and waiting time. An app cares about bugs and billing. Pick a template or write your own topics
                with a short description, then reclassify every review.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-background p-6">
              {[
                ["Service business", ["Cleanliness", "Waiting & scheduling", "Staff & attitude", "Price & promos", "Results & effects", "Facilities"]],
                ["Software / app", ["Bugs & errors", "Performance", "Usability", "Billing", "Support", "Features"]],
                ["Restaurant / café", ["Food & drinks", "Service", "Cleanliness", "Price", "Waiting", "Ambience"]],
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

        <section id="workflow" className="mx-auto max-w-6xl px-6 py-20">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">A simple team workflow</h2>
              <p className="mt-3 text-muted">Every review has a status and an owner. Your team knows what has been handled and what has not.</p>
            </div>
            <StatusDiagram />
          </div>
        </section>

        <section id="pricing" className="bg-white">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="text-3xl font-semibold tracking-tight">Pricing</h2>
            <p className="mt-2 text-muted">Free to self-host. A hosted cloud version is in preparation; the prices below are indicative.</p>
            <div className="mt-8 grid gap-4 md:grid-cols-4">
              {[
                { n: "Self-host", p: "Free", d: ["Core features", "Your own API key", "Unlimited reviews"], cta: "Get started", href: "/inbox", on: true },
                { n: "Starter", p: "~$15/mo", d: ["5,000 reviews/month", "2 team members", "Custom topics"], cta: "Coming soon" },
                { n: "Pro", p: "~$49/mo", d: ["50,000 reviews/month", "Rules & integrations", "All connectors"], cta: "Coming soon" },
                { n: "Enterprise", p: "Contract", d: ["SSO & audit export", "SLA", "White-label"], cta: "Coming soon" },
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
          <h2 className="text-3xl font-semibold tracking-tight">Frequently asked questions</h2>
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
            <h2 className="text-3xl font-semibold tracking-tight">Start with a single CSV file</h2>
            <p className="mx-auto mt-3 max-w-md text-indigo-100">Import your reviews and see topics and priorities within minutes.</p>
            <Link href="/inbox" className={`${btn} mt-6 bg-white text-brand hover:bg-indigo-50`}>Try the demo</Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8 text-center text-sm text-muted">
        <Logo size={22} />
        <p className="mt-2">Simple, transparent sentiment classification for customer reviews.</p>
      </footer>
    </>
  );
}
