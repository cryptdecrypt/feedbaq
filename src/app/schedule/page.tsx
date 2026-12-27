"use client";
import { useCallback, useEffect, useState } from "react";
import { BizPage, amount, card, input, money, primary, quiet } from "@/components/biz";
import { api, jsonInit } from "@/lib/client";
import { Fab, Skeleton } from "@/components/Mobile";
import { Sheet } from "@/components/Sheet";

type Shift = { id: number; name: string; start: string; end: string };
type Req = { id: number; type: "overtime" | "claim" | "loan" | "swap"; userId: number; name: string; day: string; hours: number | null; amount: number | null; installment: number | null; note: string; status: string; otherName: string | null };
type Data = { role: string; me: number; today: string; currency: string; week: string; days: string[]; shifts: Shift[]; people: { id: number; name: string }[]; roster: { userId: number; day: string; shiftId: number }[]; requests: Req[] };

const TYPE = { overtime: "Overtime", claim: "Expense claim", loan: "Salary advance / loan", swap: "Shift swap" };
const BADGE: Record<string, string> = { pending: "bg-amber-100 text-amber-800", approved: "bg-green-100 text-green-800", rejected: "bg-red-100 text-red-800", cancelled: "bg-slate-100 text-muted" };
const label = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const shiftDays = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
const blank = { type: "overtime" as Req["type"], day: "", hours: "", amount: "", installment: "", otherId: "", note: "" };

export default function Schedule() {
  const [data, setData] = useState<Data | null>(null);
  const [week, setWeek] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const [f, setF] = useState(blank);
  const [asking, setAsking] = useState(false);
  const [s, setS] = useState({ name: "", start: "09:00", end: "17:00" });
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    api<Data & { error?: string }>(`/api/hr${week ? `?week=${week}` : ""}`).then((r) => { if (!live) return; if (r.ok) setData(r.data); else setError(r.data.error ?? "Could not load."); });
    return () => { live = false; };
  }, [tick, week]);
  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const r = await api<{ error?: string }>("/api/hr", jsonInit("POST", body));
    setBusy(false);
    if (!r.ok) setError(r.data.error ?? "Something went wrong. Please try again.");
    reload();
    return r.ok;
  }
  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const n = (v: string) => (v === "" ? undefined : Number(v));
    if (await send({ action: "request.add", type: f.type, day: f.day, hours: n(f.hours), amount: n(f.amount), installment: n(f.installment), otherId: n(f.otherId), note: f.note })) { setF({ ...blank, type: f.type }); setAsking(false); }
  }
  const admin = data?.role === "admin";
  const cell = (userId: number, day: string) => data?.roster.find((r) => r.userId === userId && r.day === day)?.shiftId;
  const plan = (p: { id: number; name: string }, d: string) => admin ? (
    <select aria-label={`${p.name}, ${label(d)}`} className="min-h-11 w-full rounded-lg border border-line bg-white px-1 text-xs" value={cell(p.id, d) ?? ""} onChange={(e) => send({ action: "roster.set", userId: p.id, day: d, shiftId: e.target.value ? Number(e.target.value) : null })}>
      <option value="">Off</option>{data?.shifts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
    </select>
  ) : <span className="text-xs">{data?.shifts.find((x) => x.id === cell(p.id, d))?.name ?? "–"}</span>;
  const detail = (r: Req) => r.type === "overtime" ? `${r.hours} h on ${r.day}` : r.type === "swap" ? `${r.day} with ${r.otherName ?? "a colleague"}` : r.type === "claim" ? `${money(r.amount!, data!.currency)} on ${r.day}` : `${money(r.amount!, data!.currency)}, ${money(r.installment!, data!.currency)} a month`;

  return (
    <BizPage active="schedule" title="Schedule & requests" hint="Who works when, and overtime, claims, loans and shift swaps." error={error}>
      {!data ? <Skeleton /> : (
        <>
          <section className={`${card} space-y-3`}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto font-semibold">Week of {label(data.week)}</h2>
              <button type="button" className={quiet} onClick={() => setWeek(shiftDays(data.week, -7))}>Previous</button>
              <button type="button" className={quiet} onClick={() => setWeek(shiftDays(data.week, 7))}>Next</button>
              {admin && <button type="button" className={quiet} disabled={busy} onClick={() => send({ action: "roster.copy", week: data.week })}>Copy last week</button>}
            </div>
            {data.shifts.length === 0 ? <p className="text-sm text-muted">{admin ? "Add a shift below, then give it to people here." : "No shifts have been set up yet."}</p> : (
              <>
              {/* Phones show one day at a time; swipe sideways for the next. */}
              <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 lg:hidden">
                {data.days.map((d) => (
                  <li key={d} className={`w-[85%] shrink-0 snap-start rounded-xl border p-3 ${d === data.today ? "border-brand" : "border-line"}`}>
                    <h3 className="mb-1 text-sm font-semibold">{label(d)}</h3>
                    {data.people.map((p) => <div key={p.id} className="flex items-center gap-2 py-1 text-sm"><span className="grow">{p.name}</span><span className="w-32 text-right">{plan(p, d)}</span></div>)}
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[46rem] text-left text-sm">
                  <thead className="text-xs text-muted"><tr><th className="py-1 pr-2">Name</th>{data.days.map((d) => <th key={d} className={`px-1 ${d === data.today ? "text-brand" : ""}`}>{label(d)}</th>)}</tr></thead>
                  <tbody>
                    {data.people.map((p) => (
                      <tr key={p.id} className="border-t border-line">
                        <th scope="row" className="py-1.5 pr-2 font-medium">{p.name}</th>
                        {data.days.map((d) => (
                          <td key={d} className="px-1 py-1">{plan(p, d)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
            <ul className="flex flex-wrap gap-2 text-xs">
              {data.shifts.map((x) => <li key={x.id} className="flex items-center gap-1 rounded-full border border-line px-3 py-1">{x.name} {x.start}–{x.end}{admin && <button type="button" aria-label={`Delete shift ${x.name}`} className="min-h-8 px-1 text-red-700" onClick={() => window.confirm(`Delete the shift "${x.name}"? Days planned with it become days off.`) && send({ action: "shift.delete", id: x.id })}>×</button>}</li>)}
            </ul>
            {admin && (
              <form className="grid gap-2 sm:grid-cols-4 sm:items-end" onSubmit={async (e) => { e.preventDefault(); if (await send({ action: "shift.save", ...s })) setS({ ...s, name: "" }); }}>
                <label className="text-xs text-muted">Shift name<input required maxLength={40} className={input} value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} /></label>
                <label className="text-xs text-muted">Starts<input type="time" required className={input} value={s.start} onChange={(e) => setS({ ...s, start: e.target.value })} /></label>
                <label className="text-xs text-muted">Ends<input type="time" required className={input} value={s.end} onChange={(e) => setS({ ...s, end: e.target.value })} /></label>
                <button className={primary} disabled={busy}>Add shift</button>
              </form>
            )}
          </section>

          {!asking && <Fab label="New request" onClick={() => setAsking(true)} />}
          <Sheet title="New request" open={asking} onClose={() => setAsking(false)}>
          <form className={`${card} grid gap-2 sm:grid-cols-4 sm:items-end`} onSubmit={ask}>
            <h2 className="font-semibold max-lg:hidden sm:col-span-4">New request</h2>
            <label className="text-xs text-muted">Kind<select className={input} value={f.type} onChange={(e) => setF({ ...blank, type: e.target.value as Req["type"], day: f.day })}>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="text-xs text-muted">Date<input type="date" required className={input} value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} /></label>
            {f.type === "overtime" && <label className="text-xs text-muted">Hours<input type="number" required min={0.5} max={16} step={0.5} className={input} value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} /></label>}
            {(f.type === "claim" || f.type === "loan") && <label className="text-xs text-muted">Amount<input required inputMode="numeric" className={input} value={f.amount} onChange={(e) => setF({ ...f, amount: amount(e.target.value, data.currency) })} /></label>}
            {f.type === "loan" && <label className="text-xs text-muted">Repay each month<input required inputMode="numeric" className={input} value={f.installment} onChange={(e) => setF({ ...f, installment: amount(e.target.value, data.currency) })} /></label>}
            {f.type === "swap" && <label className="text-xs text-muted">Swap with<select required className={input} value={f.otherId} onChange={(e) => setF({ ...f, otherId: e.target.value })}><option value="">Choose</option>{data.people.filter((p) => p.id !== data.me).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
            <label className="text-xs text-muted sm:col-span-3">Note<input maxLength={300} className={input} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
            <button className={primary} disabled={busy}>Send request</button>
          </form>
          </Sheet>

          <section className={card}>
            <h2 className="mb-2 font-semibold">{admin ? "Requests" : "My requests"}</h2>
            <ul className="divide-y divide-line text-sm">
              {data.requests.length === 0 && <li className="py-2 text-muted">No requests yet.</li>}
              {data.requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="min-w-0 grow"><b>{r.name}</b> · {TYPE[r.type]} · {detail(r)}{r.note && <span className="block break-words text-muted">{r.note}</span>}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${BADGE[r.status] ?? ""}`}>{r.status}</span>
                  {admin && r.status === "pending" && <><button className={primary} disabled={busy} onClick={() => send({ action: "request.decide", id: r.id, approve: true })}>Approve</button><button className={quiet} disabled={busy} onClick={() => send({ action: "request.decide", id: r.id, approve: false })}>Reject</button></>}
                  {r.userId === data.me && r.status === "pending" && <button className="min-h-11 px-2 text-xs text-red-700" onClick={() => send({ action: "request.cancel", id: r.id })}>Cancel</button>}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </BizPage>
  );
}
