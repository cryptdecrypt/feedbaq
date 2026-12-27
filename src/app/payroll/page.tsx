"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BizPage, amount, card, input, money, primary, quiet } from "@/components/biz";
import { api, jsonInit } from "@/lib/client";
import { Skeleton } from "@/components/Mobile";

type Detail = { base: number; allowance: number; hours: number; overtime: number; claims: number; lateDays: number; late: number; unpaidDays: number; unpaid: number; adjustment: number; loan: number; total: number };
type Slip = { id: number; userId: number | null; name: string; month: string; detail: Detail; total: number };
type Person = { id: number; name: string; base: number; allowance: number; rate: number; penalty: number };
type Data = { role: string; free: boolean; currency: string; month: string; mine: Slip[]; people?: Person[]; done?: Slip[]; drafts?: (Detail & { userId: number; name: string })[] };

export default function Payroll() {
  const [data, setData] = useState<Data | null>(null);
  const [month, setMonth] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    api<Data & { error?: string }>(`/api/hr?view=payroll${month ? `&month=${month}` : ""}`).then((r) => { if (!live) return; if (r.ok) setData(r.data); else setError(r.data.error ?? "Could not load."); });
    return () => { live = false; };
  }, [tick, month]);
  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const r = await api<{ error?: string }>("/api/hr", jsonInit("POST", body));
    setBusy(false);
    if (!r.ok) setError(r.data.error ?? "Something went wrong. Please try again.");
    reload();
    return r.ok;
  }
  const fmt = (n: number) => money(n, data?.currency ?? "USD");
  const lines = (d: Detail) => ([["Base salary", d.base], ["Allowance", d.allowance], [`Overtime (${d.hours} h)`, d.overtime], ["Expense claims", d.claims], [`Late (${d.lateDays} days)`, -d.late], [`Unpaid leave (${d.unpaidDays} days)`, -d.unpaid], ["Adjustment", d.adjustment], ["Loan repayment", -d.loan]] as [string, number][]).filter(([, v]) => v !== 0);
  const Lines = ({ d }: { d: Detail }) => <dl className="space-y-0.5 text-sm">{lines(d).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="tabular-nums">{fmt(v)}</dd></div>)}<div className="flex justify-between gap-3 border-t border-line pt-1 font-bold"><dt>Take home</dt><dd className="tabular-nums">{fmt(d.total)}</dd></div></dl>;
  const admin = data?.role === "admin";

  return (
    <BizPage active="payroll" title="Payroll" hint="Monthly pay from salary, attendance, overtime, claims and loans. Tax and social insurance are not calculated." error={error}>
      {!data ? <Skeleton /> : (
        <>
          {admin && data.free && <p className={`${card} text-sm`}>Payroll is part of the paid plans. <Link href="/billing" className="font-semibold text-brand underline">See plans</Link></p>}
          {admin && data.drafts && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="mr-auto font-semibold">To finalise</h2>
                <input type="month" aria-label="Month" className={`${input} !w-auto`} value={data.month} onChange={(e) => setMonth(e.target.value)} />
              </div>
              {data.drafts.length === 0 && <p className="text-sm text-muted">Everyone has been finalised for this month.</p>}
              <div className="grid gap-3 md:grid-cols-2">
                {data.drafts.map((d) => (
                  <section key={d.userId} className={`${card} space-y-2`} aria-label={`Pay for ${d.name}`}>
                    <h3 className="font-semibold">{d.name}</h3>
                    <Lines d={d} />
                    {lines(d).length === 0 && <p className="text-xs text-muted">Set a salary below first.</p>}
                    <button className={primary} disabled={busy || lines(d).length === 0} onClick={() => window.confirm(`Finalise ${data.month} for ${d.name}: ${fmt(d.total)}? It is recorded as a business expense.`) && send({ action: "pay.finalize", userId: d.userId, month: data.month, expected: d.total })}>Finalise</button>
                  </section>
                ))}
              </div>
              {data.done && data.done.length > 0 && (
                <section className={card}>
                  <h2 className="mb-2 font-semibold">Finalised for {data.month}</h2>
                  <ul className="divide-y divide-line text-sm">
                    {data.done.map((x) => <li key={x.id} className="flex flex-wrap items-center gap-3 py-2"><b className="grow">{x.name}</b><span className="tabular-nums">{fmt(x.total)}</span><button className="min-h-11 px-2 text-xs text-red-700" onClick={() => window.confirm(`Undo ${x.name}'s payslip for ${x.month}? The expense is removed too.`) && send({ action: "pay.delete", id: x.id })}>Undo</button></li>)}
                  </ul>
                </section>
              )}
              <section className={`${card} space-y-2`}>
                <h2 className="font-semibold">Salary settings</h2>
                <p className="text-xs text-muted">Only owners see these.</p>
                {data.people?.map((p) => <PayProfile key={`${p.id}-${p.base}-${p.allowance}-${p.rate}-${p.penalty}`} person={p} currency={data.currency} busy={busy} send={send} />)}
              </section>
            </>
          )}
          <section className={card}>
            <h2 className="mb-2 font-semibold">My payslips</h2>
            {data.mine.length === 0 ? <p className="text-sm text-muted">No payslips yet.</p> : data.mine.map((x) => (
              <details key={x.id} className="border-t border-line py-2 first:border-0">
                <summary className="flex cursor-pointer justify-between gap-3 text-sm font-medium"><span>{x.month}</span><span className="tabular-nums">{fmt(x.total)}</span></summary>
                <div className="mt-2 max-w-sm space-y-2"><Lines d={x.detail} /><button className={`${quiet} print:hidden`} onClick={() => window.print()}>Print</button></div>
              </details>
            ))}
          </section>
        </>
      )}
    </BizPage>
  );
}

function PayProfile({ person, currency, busy, send }: { person: Person; currency: string; busy: boolean; send: (b: Record<string, unknown>) => Promise<boolean> }) {
  const [f, setF] = useState({ base: String(person.base || ""), allowance: String(person.allowance || ""), rate: String(person.rate || ""), penalty: String(person.penalty || "") });
  const field = (key: keyof typeof f, text: string) => <label className="text-xs text-muted">{text}<input inputMode="numeric" className={input} value={f[key]} onChange={(e) => setF({ ...f, [key]: amount(e.target.value, currency) })} /></label>;
  return (
    <form aria-label={`Salary of ${person.name}`} className="grid gap-2 border-t border-line pt-2 sm:grid-cols-6 sm:items-end" onSubmit={(e) => { e.preventDefault(); send({ action: "pay.profile", userId: person.id, base: Number(f.base) || 0, allowance: Number(f.allowance) || 0, rate: Number(f.rate) || 0, penalty: Number(f.penalty) || 0 }); }}>
      <b className="pb-3 text-sm">{person.name}</b>
      {field("base", "Base a month")}{field("allowance", "Allowance")}{field("rate", "Overtime per hour")}{field("penalty", "Cut per late day")}
      <button className={quiet} disabled={busy}>Save</button>
    </form>
  );
}
