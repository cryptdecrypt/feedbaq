import { DECISION_META, type Decision } from "@/lib/decision";
import { Sticker } from "./Sticker";

const Stamp = ({ d }: { d: Decision }) => <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${DECISION_META[d].style}`}>{DECISION_META[d].label}</span>;
const Bar = ({ label, v, c }: { label: string; v: number; c: string }) => (
  <div className="flex items-center gap-3 text-xs"><span className="w-16 text-muted">{label}</span>
    <span className="h-1.5 flex-1 rounded-full bg-slate-100"><span className={`block h-full rounded-full ${c}`} style={{ width: `${(v / 4) * 100}%` }} /></span><span className="w-6 text-right font-medium">{v.toFixed(1)}</span></div>
);

/** Three annotated product previews: import, decide, reply. Sample content only. */
export function ProductPreviews() {
  return (
    <div className="mesh-soft grid gap-6 rounded-[2rem] p-6 pb-14 pt-14 md:grid-cols-3 md:p-10 md:pt-16">
      <div className="relative">
        <Sticker className="-top-9 right-3" arrow="down-left">Four ways in</Sticker>
        <div className="h-full rounded-2xl bg-white p-5 shadow-xl shadow-indigo-900/5">
          <div className="text-sm font-semibold">Import reviews</div>
          <div className="mt-3 rounded-xl border-2 border-dashed border-line p-4 text-center text-sm text-muted">Drop a CSV here<br /><span className="text-xs">or choose a file</span></div>
          <ul className="mt-4 space-y-2.5 text-sm">
            {[["CSV file", true], ["Trustpilot export", true], ["Google Play export", true], ["App Store (pull)", true]].map(([n]) => (
              <li key={n as string} className="flex items-center justify-between"><span>{n as string}</span>
                <span className="h-5 w-9 rounded-full bg-brand p-0.5"><span className="ml-auto block h-4 w-4 rounded-full bg-white" /></span></li>
            ))}
          </ul>
          <div className="mt-4 rounded-lg bg-brand-soft px-3 py-2 text-xs text-brand">Emails, phones and cards are removed before analysis.</div>
        </div>
      </div>

      <div className="relative">
        <Sticker className="-top-9 left-1/2 -translate-x-1/2" arrow="none">One action per review</Sticker>
        <div className="h-full rounded-2xl bg-white p-5 shadow-xl shadow-indigo-900/5">
          <div className="flex items-center justify-between"><span className="text-sm font-semibold">New review</span><Stamp d="escalate" /></div>
          <p className="mt-3 text-[15px] leading-snug">“Allergic reaction two days after the facial. I want a refund and I will tell everyone.”</p>
          <div className="mt-4 space-y-2"><Bar label="Urgency" v={3.8} c="bg-[var(--d-escalate)]" /><Bar label="Sentiment" v={0.3} c="bg-[var(--d-none)]" /><Bar label="Churn risk" v={3.6} c="bg-[var(--d-reply)]" /></div>
          <div className="mt-4 flex gap-2 text-xs"><span className="rounded-full bg-slate-100 px-2.5 py-1">Needs a reply</span><span className="rounded-full bg-slate-100 px-2.5 py-1">Owner: you</span></div>
          <div className="mt-4 border-t border-line pt-3 text-xs text-muted">Why: urgency and churn risk are both high.</div>
        </div>
      </div>

      <div className="relative">
        <Sticker className="-top-9 right-3" arrow="down-left">AI reply draft</Sticker>
        <div className="h-full rounded-2xl bg-white p-5 shadow-xl shadow-indigo-900/5">
          <div className="flex items-center justify-between"><span className="text-sm font-semibold">Reply</span><Stamp d="reply" /></div>
          <p className="mt-3 text-sm text-muted">“Booked for 9:00 and seen at 10:30. Nobody told me anything.”</p>
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-snug">Thank you for telling us, and we are sorry you waited without an update. We have reminded the team to let guests know about delays. Please message us and we will make it right.</div>
          <div className="mt-3 flex items-center justify-between"><span className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white">Copy reply</span><span className="text-xs text-muted">Written in the review’s language</span></div>
          <div className="mt-4 border-t border-line pt-3 text-xs text-muted">Status: <b className="text-foreground">In review</b> · Assigned to Maya</div>
        </div>
      </div>
    </div>
  );
}

/** Dark "insights" panel: a faithful sketch of the decision queue and counts, with sample numbers. */
export function InsightsPanel() {
  const rows: [Decision, number][] = [["escalate", 3], ["reply", 12], ["idea", 7], ["thank", 41], ["none", 9], ["ignore", 4]];
  const max = 41;
  return (
    <div className="mx-auto max-w-5xl rounded-3xl border border-white/10 bg-white/5 p-3 shadow-2xl shadow-black/40 backdrop-blur md:p-5">
      <div className="grid gap-4 md:grid-cols-[1.1fr_1fr]">
        <div className="rounded-2xl bg-[#101a33] p-5">
          <div className="text-sm font-medium text-white/90">This week by decision</div>
          <div className="mt-4 space-y-3">
            {rows.map(([d, n]) => (
              <div key={d} className="flex items-center gap-3 text-sm">
                <span className="w-24 text-white/70">{DECISION_META[d].label}</span>
                <span className="h-2.5 flex-1 rounded-full bg-white/10"><span className={`block h-full rounded-full ${DECISION_META[d].bar}`} style={{ width: `${(n / max) * 100}%` }} /></span>
                <span className="w-7 text-right font-medium text-white">{n}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 text-xs text-white/40">Sample data</div>
        </div>
        <div className="space-y-3">
          {([["escalate", "Allergic reaction after the facial. Wants a refund.", "Today"], ["reply", "Waited 90 minutes with no update.", "Within 24h"], ["idea", "Please open on Sundays.", "Log it"]] as [Decision, string, string][]).map(([d, t, w]) => (
            <div key={t} className="flex items-center gap-3 rounded-2xl bg-[#101a33] p-4">
              <span className={`h-9 w-1.5 rounded-full ${DECISION_META[d].bar}`} />
              <div className="flex-1 text-sm text-white/90">{t}</div>
              <span className="text-xs text-white/50">{w}</span>
            </div>
          ))}
          <div className="rounded-2xl border border-white/10 p-4 text-sm text-white/70">3 reviews are flagged “?” for a quick human check.</div>
        </div>
      </div>
    </div>
  );
}

const FAN: { d: Decision; t: string; who: string; rot: string; y: string; stars: number }[] = [
  { d: "thank", t: "Best facial I have had. Thank you, Maya!", who: "Sample review", rot: "-8deg", y: "md:mt-10", stars: 5 },
  { d: "reply", t: "Do you offer a student discount?", who: "Sample review", rot: "-4deg", y: "md:mt-3", stars: 3 },
  { d: "escalate", t: "Allergic reaction. I want a refund.", who: "Sample review", rot: "0deg", y: "md:-mt-2", stars: 1 },
  { d: "idea", t: "Please open on Sundays too!", who: "Sample review", rot: "4deg", y: "md:mt-3", stars: 4 },
  { d: "ignore", t: "Buy cheap followers now!!", who: "Sample review", rot: "8deg", y: "md:mt-10", stars: 5 },
];

/** Cards fanned in an arc, each stamped with the decision Feedbaq would make. */
export function ReviewFan() {
  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-5 md:gap-3">
      {FAN.map((c, i) => (
        <div key={c.t} className={`${c.y} floaty rounded-2xl bg-white p-4 shadow-xl shadow-indigo-900/10`} style={{ ["--r" as string]: c.rot, animationDelay: `${i * 0.8}s`, transform: `rotate(${c.rot})` }}>
          <div className="flex items-center justify-between"><span className="text-amber-400" role="img" aria-label={`${c.stars} out of 5 stars`}>{"★".repeat(c.stars)}<span className="text-slate-200">{"★".repeat(5 - c.stars)}</span></span><span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${DECISION_META[c.d].style}`}>{DECISION_META[c.d].label}</span></div>
          <p className="mt-3 min-h-[3.6rem] text-[15px] leading-snug">“{c.t}”</p>
          <div className="mt-3 text-xs text-muted">{c.who}</div>
        </div>
      ))}
    </div>
  );
}
