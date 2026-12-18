import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = {
  title: "Benchmark · Feedbaq",
  description: "Multilingual sentiment benchmark: 525 labeled reviews in 7 languages, with methodology and limits.",
};

const LANGS = [
  { code: "English", acc3: 0.65, pn: 0.82, auc: 1.0 },
  { code: "German", acc3: 0.73, pn: 0.86, auc: 0.983 },
  { code: "Spanish", acc3: 0.73, pn: 0.88, auc: 0.986 },
  { code: "French", acc3: 0.61, pn: 0.78, auc: 0.934 },
  { code: "Japanese", acc3: 0.79, pn: 0.88, auc: 0.995 },
  { code: "Chinese", acc3: 0.71, pn: 0.86, auc: 0.99 },
  { code: "Indonesian", acc3: 0.89, pn: 0.96, auc: 1.0 },
];
// rows = true label, cols = predicted (neg, neu, pos)
const CM = [
  { label: "Negative", v: [156, 15, 4] },
  { label: "Neutral", v: [74, 82, 19] },
  { label: "Positive", v: [5, 24, 146] },
];
const pct = (n: number) => `${Math.round(n * 100)}%`;

function Stat({ big, title, text }: { big: string; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-6">
      <div className="text-4xl font-bold text-brand">{big}</div>
      <div className="mt-2 font-semibold">{title}</div>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </div>
  );
}

export default function Benchmark() {
  return (
    <>
      <div className="sticky top-3 z-50 px-4">
        <nav className="mx-auto flex max-w-5xl items-center justify-between rounded-full border border-line bg-white/80 px-5 py-2.5 shadow-sm backdrop-blur">
          <Link href="/"><Logo /></Link>
          <div className="hidden gap-6 text-sm text-muted md:flex">
            <Link href="/#how" className="hover:text-foreground">How it works</Link>
            <Link href="/#topics" className="hover:text-foreground">Topics</Link>
            <Link href="/#workflow" className="hover:text-foreground">Workflow</Link>
            <Link href="/benchmark" className="font-medium text-foreground">Benchmark</Link>
            <Link href="/#pricing" className="hover:text-foreground">Pricing</Link>
            <Link href="/#faq" className="hover:text-foreground">FAQ</Link>
          </div>
          <Link href="/inbox" className="inline-flex rounded-full bg-brand px-4 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark">Try the demo</Link>
        </nav>
      </div>
      <main>
        <section className="mx-auto max-w-4xl px-6 pb-10 pt-16 text-center">
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Tested on 525 reviews in 7 languages</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
            We measured how well Feedbaq separates positive from negative feedback on public, labeled data we did not tune on. Here are the numbers, including where it is weak.
          </p>
        </section>

        <section className="mx-auto grid max-w-5xl gap-5 px-6 md:grid-cols-3">
          <Stat big="0.98" title="Ranking quality (AUC)" text="A random positive review gets a higher sentiment score than a random negative one 98% of the time." />
          <Stat big="97%" title="Clear polarity" text="Of 350 positive and negative reviews, only 9 were flipped to the opposite side. Neutral predictions are excluded here." />
          <Stat big="73%" title="Strict 3-class accuracy" text="Positive, neutral, negative all counted. Neutral is the hard class, see below." />
        </section>

        <section className="mx-auto max-w-5xl px-6 py-16">
          <h2 className="text-2xl font-bold">By language</h2>
          <p className="mt-2 text-muted">75 reviews per language, balanced across negative, neutral and positive.</p>
          <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-brand-soft text-xs uppercase tracking-wide text-muted">
                <tr><th className="px-5 py-3">Language</th><th className="px-5 py-3">3-class accuracy</th><th className="px-5 py-3">Pos / neg accuracy</th><th className="px-5 py-3">AUC</th></tr>
              </thead>
              <tbody>
                {LANGS.map((l) => (
                  <tr key={l.code} className="border-t border-line">
                    <td className="px-5 py-3 font-medium">{l.code}</td>
                    <td className="px-5 py-3"><Bar v={l.acc3} /></td>
                    <td className="px-5 py-3"><Bar v={l.pn} /></td>
                    <td className="px-5 py-3 tabular-nums">{l.auc.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-6 pb-16">
          <h2 className="text-2xl font-bold">Where it gets confused</h2>
          <p className="mt-2 max-w-2xl text-muted">
            Rows are the true label, columns are what Feedbaq predicted. Most errors are 3-star reviews read as negative: in practice a 3-star review is usually a complaint with some praise, which is arguably the right call for a triage tool.
          </p>
          <div className="mt-6 inline-block overflow-hidden rounded-2xl border border-line bg-white">
            <table className="text-center text-sm">
              <thead className="bg-brand-soft text-xs uppercase tracking-wide text-muted">
                <tr><th className="px-5 py-3 text-left">True \ Predicted</th><th className="px-5 py-3">Negative</th><th className="px-5 py-3">Neutral</th><th className="px-5 py-3">Positive</th></tr>
              </thead>
              <tbody>
                {CM.map((r, i) => (
                  <tr key={r.label} className="border-t border-line">
                    <td className="px-5 py-3 text-left font-medium">{r.label}</td>
                    {r.v.map((n, j) => (
                      <td key={j} className="px-5 py-3 tabular-nums" style={{ background: i === j ? "rgba(79,70,229,.14)" : undefined, fontWeight: i === j ? 700 : 400 }}>{n}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-5xl gap-10 px-6 py-16 md:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold">Method</h2>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted">
                <li>Public labeled datasets: Amazon product reviews (English, German, Spanish, French, Japanese, Chinese) and Indonesian comments (SmSA).</li>
                <li>75 reviews per language, 25 each of negative, neutral and positive, sampled with a fixed random seed.</li>
                <li>Gold labels come from the datasets: 1–2 stars negative, 3 neutral, 4–5 positive.</li>
                <li>The sentiment score is thresholded at 1.5 and 2.5 on a 0–4 scale. The thresholds were fixed before running the test.</li>
                <li>Reviews went through the same redaction and classification pipeline as production.</li>
              </ul>
            </div>
            <div>
              <h2 className="text-2xl font-bold">Limits, stated plainly</h2>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted">
                <li>525 reviews is a small sample. Treat per-language numbers as indicative, not exact.</li>
                <li>This measures sentiment only. Topic and urgency accuracy are not covered by these datasets.</li>
                <li>Product reviews are not the same as your reviews. Run it on your own data before you rely on it.</li>
                <li>French is the weakest language here, and we have not tuned for it yet.</li>
                <li>Datasets are used for evaluation only. No review text from them is shown or redistributed here.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-6 py-16 text-center">
          <h2 className="text-2xl font-bold">Check it on your own reviews</h2>
          <p className="mt-2 text-muted">Import a CSV and see topics and priorities in minutes.</p>
          <Link href="/inbox" className="mt-6 inline-flex rounded-full bg-brand px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark">Try the demo</Link>
        </section>
      </main>
      <footer className="border-t border-line py-8 text-center text-sm text-muted">
        <Logo size={22} />
        <p className="mt-2">Simple, transparent sentiment classification for customer reviews.</p>
      </footer>
    </>
  );
}

function Bar({ v }: { v: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 w-28 rounded-full bg-brand-soft"><div className="h-2 rounded-full bg-brand" style={{ width: pct(v) }} /></div>
      <span className="tabular-nums">{pct(v)}</span>
    </div>
  );
}
