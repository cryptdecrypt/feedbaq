"use client";
import { useRef, useState } from "react";
import { amount, card, input, money, primary, quiet, useBiz, when } from "@/components/biz";

type Shift = { open: null | { id: number; opened_at: string; open_cash: number; by: string | null; expected: number; moves: { id: number; amount: number; label: string }[] } };

/** The cash drawer: open with a float, note cash in and out, close by counting. `tick` changes after a sale so the figure is re-read. */
export function ShiftBar({ tick }: { tick: number }) {
  const { data, error, busy, act } = useBiz<Shift>(`shift?t=${tick}`);
  const [cash, setCash] = useState("");
  const [label, setLabel] = useState("");
  const [value, setValue] = useState("");
  const [result, setResult] = useState("");
  const ref = useRef(""); // reused until saved, so a retry records once
  if (!data) return null;
  const cur = data.settings.currency, fmt = (n: number) => money(n, cur), o = data.open;
  const canEdit = data.role !== "viewer";

  async function close() {
    const counted = Number(cash) || 0;
    if (!confirm(`Close the shift with ${fmt(counted)} counted in the drawer?`)) return;
    const r = await act<{ expected: number }>({ action: "shift.close", counted });
    if (!r) return;
    const diff = counted - r.expected;
    setResult(diff === 0 ? "Shift closed. The drawer matches." : `Shift closed. The drawer is ${diff > 0 ? "over" : "short"} by ${fmt(Math.abs(diff))}.`);
    setCash("");
  }
  async function move(sign: 1 | -1) {
    if (!label.trim() || !Number(value)) return;
    ref.current ||= `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    if (await act({ action: "cash.move", ref: ref.current, amount: sign * Number(value), label })) { ref.current = ""; setLabel(""); setValue(""); }
  }

  return (
    <details className={`${card} print:hidden`}>
      <summary className="cursor-pointer text-sm font-semibold">
        {o ? <>Shift open since {when(o.opened_at, data.settings.timezone)} · cash in drawer {fmt(o.expected)}</> : "Cash drawer: no shift open"}
      </summary>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {result && <p role="status" className="mt-2 text-sm font-semibold">{result}</p>}
      {canEdit && !o && (
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); setResult(""); if (await act({ action: "shift.open", cash: Number(cash) || 0 })) setCash(""); }}>
          <input className={`${input} !w-auto grow`} inputMode="numeric" placeholder="Opening cash" aria-label="Opening cash" value={cash} onChange={(e) => setCash(amount(e.target.value, cur))} />
          <button className={primary} disabled={busy}>Open shift</button>
        </form>
      )}
      {o && canEdit && (
        <div className="mt-3 space-y-3 text-sm">
          <p className="text-muted">Opened{o.by ? ` by ${o.by}` : ""} with {fmt(o.open_cash)}.</p>
          <div className="flex flex-wrap gap-2">
            <input className={`${input} !w-auto grow`} maxLength={80} placeholder="Cash in or out: what for?" aria-label="Cash movement reason" value={label} onChange={(e) => setLabel(e.target.value)} />
            <input className={`${input} !w-36`} inputMode="numeric" placeholder="Amount" aria-label="Cash movement amount" value={value} onChange={(e) => setValue(amount(e.target.value, cur))} />
            <button type="button" className={quiet} disabled={busy} onClick={() => move(1)}>Cash in</button>
            <button type="button" className={quiet} disabled={busy} onClick={() => move(-1)}>Cash out</button>
          </div>
          {o.moves.length > 0 && <ul className="divide-y divide-line">{o.moves.map((m) => <li key={m.id} className="flex justify-between gap-2 py-1"><span>{m.label}</span><b>{fmt(m.amount)}</b></li>)}</ul>}
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <input className={`${input} !w-auto grow`} inputMode="numeric" placeholder="Cash counted now" aria-label="Cash counted now" value={cash} onChange={(e) => setCash(amount(e.target.value, cur))} />
            <button type="button" className={quiet} disabled={busy || cash === ""} onClick={close}>Close shift</button>
          </div>
        </div>
      )}
    </details>
  );
}
