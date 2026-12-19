// HTML/CSS mockup of the real dashboard. Sample data, not customer data.
import { DECISION_META, type Decision } from "@/lib/decision";

const COUNTS: { d: Decision; n: number }[] = [
  { d: "escalate", n: 3 }, { d: "reply", n: 11 }, { d: "idea", n: 5 }, { d: "thank", n: 42 }, { d: "none", n: 9 }, { d: "ignore", n: 2 },
];
const ROWS: { d: Decision; u: number; text: string; unsure?: boolean }[] = [
  { d: "escalate", u: 3.9, text: "Allergic reaction after the treatment. I want a refund and will warn others." },
  { d: "escalate", u: 3.6, text: "Cancelled on me twice. Switching to another clinic." },
  { d: "reply", u: 3.0, text: "Booked for 9:00, served at 10:30 with no update.", unsure: true },
  { d: "idea", u: 1.2, text: "Would love an online booking option and weekend hours." },
  { d: "thank", u: 0.1, text: "Friendly therapist and a comfortable place. Will be back." },
];

export function DashboardMockup() {
  return (
    <div className="relative">
      <span className="note left-4 -top-3 hidden md:block">one decision per review</span>
      <span className="note right-6 top-[150px] hidden md:block">worst first</span>
      <span className="note -bottom-3 left-10 hidden md:block">? = double-check</span>
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
        <div className="flex items-center gap-1.5 border-b border-line bg-slate-50 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-green-300" />
          <span className="ml-3 text-xs text-muted">Feedbaq · Inbox</span>
        </div>
        <div className="grid grid-cols-3 gap-2 p-4 md:grid-cols-6">
          {COUNTS.map((c) => (
            <div key={c.d} className={`rounded-xl border p-2.5 ${c.d === "escalate" ? "border-red-200 bg-red-50" : "border-line"}`}>
              <div className="text-xl font-semibold">{c.n}</div>
              <span className={`mt-1 inline-block rounded-full px-1.5 py-0.5 text-[10px] font-medium ${DECISION_META[c.d].style}`}>{DECISION_META[c.d].label}</span>
            </div>
          ))}
        </div>
        <table className="w-full text-left text-xs">
          <thead><tr className="border-y border-line text-muted"><th className="px-4 py-2">Decision</th><th className="px-2">Urgency</th><th className="px-2 pr-4">Review</th></tr></thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.text} className="border-b border-line last:border-0">
                <td className="whitespace-nowrap px-4 py-2.5">
                  <span className={`rounded-full px-2 py-0.5 font-medium ${DECISION_META[r.d].style}`}>{DECISION_META[r.d].label}</span>
                  {r.unsure && <span className="ml-1 text-amber-700">?</span>}
                </td>
                <td className="px-2 font-medium">{r.u.toFixed(1)}</td>
                <td className="max-w-[260px] truncate px-2 pr-4 text-muted">{r.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
