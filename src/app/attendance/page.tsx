"use client";
import { useCallback, useEffect, useState } from "react";
import { BizPage, card, input, primary, quiet } from "@/components/biz";
import { LEAVE_KINDS, type LeaveKind, leaveDays } from "@/lib/attendance";
import { api, jsonInit } from "@/lib/client";
import { Skeleton } from "@/components/Mobile";

type Rec = { day: string; in: string; out: string | null; late: number };
type Leave = { id: number; kind: LeaveKind; start: string; end: string; reason: string; status: string; name?: string };
type Data = {
  role: string; today: string; month: string; free: boolean; gps: boolean; open: { day: string; in: string } | null; used: number; mine: Rec[]; leaves: Leave[];
  settings: { timezone: string; workStart: string; grace: number; quota: number; lat: number | null; lng: number | null; radius: number };
  team?: { id: number; name: string; jobTitle: string | null; in: string | null; out: string | null; late: number | null; leave: LeaveKind | null }[];
  requests?: Leave[];
  recap?: { id: number; name: string; days: number; lateDays: number; lateMinutes: number; noOut: number; leaveDays: number }[];
};

const BADGE: Record<string, string> = { pending: "bg-amber-100 text-amber-800", approved: "bg-green-100 text-green-800", rejected: "bg-red-100 text-red-800", cancelled: "bg-slate-100 text-muted" };
const Badge = ({ s }: { s: string }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${BADGE[s] ?? ""}`}>{s}</span>;
const range = (l: Leave) => `${l.start === l.end ? l.start : `${l.start} to ${l.end}`} (${leaveDays(l.start, l.end)} day${leaveDays(l.start, l.end) > 1 ? "s" : ""})`;

const position = () => new Promise<{ lat: number; lng: number } | null>((done) => {
  if (!navigator.geolocation) return done(null);
  navigator.geolocation.getCurrentPosition((p) => done({ lat: p.coords.latitude, lng: p.coords.longitude }), () => done(null), { enableHighAccuracy: true, timeout: 10_000 });
});

export default function Attendance() {
  const [data, setData] = useState<Data | null>(null);
  const [month, setMonth] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState("");
  const [leave, setLeave] = useState({ kind: "annual" as LeaveKind, start: "", end: "", reason: "" });
  const [fix, setFix] = useState({ userId: "", day: "", in: "", out: "" });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    api<Data & { error?: string }>(`/api/attendance${month ? `?month=${month}` : ""}`).then((r) => { if (!live) return; if (r.ok) setData(r.data); else setError(r.data.error ?? "Could not load."); });
    return () => { live = false; };
  }, [tick, month]);
  const zone = data?.settings.timezone;
  useEffect(() => {
    // The shop's clock, which is what gets recorded, not the phone's.
    const show = () => setNow(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone }));
    show();
    const t = setInterval(show, 15_000);
    return () => clearInterval(t);
  }, [zone]);

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const r = await api<{ error?: string }>("/api/attendance", jsonInit("POST", body));
    setBusy(false);
    if (!r.ok) setError(r.data.error ?? "Something went wrong. Please try again.");
    reload();
    return r.ok;
  }
  async function clock() {
    setBusy(true);
    const at = data!.gps ? await position() : null;
    await send({ action: data!.open ? "clock.out" : "clock.in", ...at });
  }
  const admin = data?.role === "admin";
  const done = data && !data.open && data.mine[0]?.day === data.today && data.mine[0].out;

  return (
    <BizPage active="attendance" title="Attendance & leave" hint="Clock in, ask for leave and see who is in today." error={error}>
      {!data ? <Skeleton /> : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <section className={`${card} space-y-3 text-center`} aria-label="Clock in and out">
              <p className="text-sm text-muted">{data.today} · {data.settings.timezone} time · work starts {data.settings.workStart}</p>
              <p className="font-display text-5xl font-bold tabular-nums">{now}</p>
              <p className="text-sm">{data.open ? `You clocked in at ${data.open.in}.` : done ? `Done for today: ${data.mine[0].in} to ${data.mine[0].out}.` : "You have not clocked in yet."}</p>
              <button className={`${primary} w-full !min-h-14 !text-base`} disabled={busy || !!done} onClick={clock}>{data.open ? "Clock out" : "Clock in"}</button>
              {data.gps && <p className="text-xs text-muted">This shop checks your location. It is measured, not stored.</p>}
            </section>
            <form className={`${card} space-y-2`} onSubmit={async (e) => { e.preventDefault(); if (await send({ action: "leave.request", ...leave })) setLeave({ ...leave, start: "", end: "", reason: "" }); }}>
              <h2 className="font-semibold">Ask for leave</h2>
              <p className="text-xs text-muted">Annual leave used this year: {data.used} of {data.settings.quota} days.</p>
              <label className="block text-xs text-muted">Type<select className={input} value={leave.kind} onChange={(e) => setLeave({ ...leave, kind: e.target.value as LeaveKind })}>{Object.entries(LEAVE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-muted">From<input type="date" required className={input} value={leave.start} onChange={(e) => setLeave({ ...leave, start: e.target.value, end: leave.end < e.target.value ? e.target.value : leave.end })} /></label>
                <label className="text-xs text-muted">To<input type="date" required min={leave.start} className={input} value={leave.end} onChange={(e) => setLeave({ ...leave, end: e.target.value })} /></label>
              </div>
              <label className="block text-xs text-muted">Reason<input maxLength={300} className={input} value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} /></label>
              <button className={primary} disabled={busy}>Send request</button>
            </form>
          </div>

          {admin && data.requests && data.requests.length > 0 && (
            <section className={card}>
              <h2 className="mb-2 font-semibold">Leave requests and upcoming leave</h2>
              <ul className="divide-y divide-line">
                {data.requests.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <span className="min-w-0 grow"><b>{l.name}</b> · {LEAVE_KINDS[l.kind]} · {range(l)}{l.reason && <span className="block break-words text-muted">{l.reason}</span>}</span>
                    <Badge s={l.status} />
                    {l.status === "pending" && <button className={primary} disabled={busy} onClick={() => send({ action: "leave.decide", id: l.id, approve: true })}>Approve</button>}
                    <button className={quiet} disabled={busy} onClick={() => send({ action: "leave.decide", id: l.id, approve: false })}>Reject</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {admin && data.team && (
            <section className={card}>
              <h2 className="mb-2 font-semibold">Today</h2>
              <ul className="divide-y divide-line text-sm">
                {data.team.map((u) => (
                  <li key={u.id} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="grow"><b>{u.name}</b>{u.jobTitle && <span className="text-muted"> · {u.jobTitle}</span>}</span>
                    <span className="tabular-nums">{u.in ? `${u.in} – ${u.out ?? "still in"}` : u.leave ? LEAVE_KINDS[u.leave] : "Not in"}</span>
                    {!!u.late && <span className="rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-800">{u.late} min late</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {admin && data.recap && (
            <section className={`${card} space-y-2`}>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="mr-auto font-semibold">Monthly summary</h2>
                <input type="month" aria-label="Month" className={`${input} !w-auto`} value={data.month} onChange={(e) => setMonth(e.target.value)} />
                {!data.free && <a className={quiet} href={`/api/attendance?csv=1&month=${data.month}`} download>Download CSV</a>}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[30rem] text-left text-sm">
                  <thead className="text-xs text-muted"><tr><th className="py-1">Name</th><th>Days in</th><th>Late days</th><th>Late minutes</th><th>No clock-out</th><th>Leave days</th></tr></thead>
                  <tbody>{data.recap.map((r) => <tr key={r.id} className="border-t border-line"><td className="py-1.5 font-medium">{r.name}</td><td>{r.days}</td><td>{r.lateDays}</td><td>{r.lateMinutes}</td><td>{r.noOut}</td><td>{r.leaveDays}</td></tr>)}</tbody>
                </table>
              </div>
              {data.free && <p className="text-xs text-muted">Free shows the last 7 days. Paid plans keep 12 months in view and add the CSV download.</p>}
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-brand">Correct or add a day</summary>
                <form className="mt-2 grid gap-2 sm:grid-cols-5 sm:items-end" onSubmit={async (e) => { e.preventDefault(); if (await send({ action: "attendance.fix", userId: Number(fix.userId), day: fix.day, in: fix.in, out: fix.out || null })) setFix({ userId: "", day: "", in: "", out: "" }); }}>
                  <label className="text-xs text-muted">Person<select required className={input} value={fix.userId} onChange={(e) => setFix({ ...fix, userId: e.target.value })}><option value="">Choose</option>{data.team?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
                  <label className="text-xs text-muted">Date<input type="date" required max={data.today} className={input} value={fix.day} onChange={(e) => setFix({ ...fix, day: e.target.value })} /></label>
                  <label className="text-xs text-muted">Clock in<input type="time" required className={input} value={fix.in} onChange={(e) => setFix({ ...fix, in: e.target.value })} /></label>
                  <label className="text-xs text-muted">Clock out<input type="time" className={input} value={fix.out} onChange={(e) => setFix({ ...fix, out: e.target.value })} /></label>
                  <button className={primary} disabled={busy}>Save day</button>
                </form>
              </details>
            </section>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <section className={card}>
              <h2 className="mb-2 font-semibold">My days</h2>
              <ul className="divide-y divide-line text-sm">
                {data.mine.length === 0 && <li className="py-2 text-muted">Nothing yet.</li>}
                {data.mine.map((r) => <li key={r.day} className="flex gap-2 py-1.5"><span className="grow">{r.day}</span><span className="tabular-nums">{r.in} – {r.out ?? "…"}</span>{r.late > 0 && <span className="text-amber-700">{r.late} min late</span>}</li>)}
              </ul>
            </section>
            <section className={card}>
              <h2 className="mb-2 font-semibold">My leave</h2>
              <ul className="divide-y divide-line text-sm">
                {data.leaves.length === 0 && <li className="py-2 text-muted">No requests yet.</li>}
                {data.leaves.map((l) => <li key={l.id} className="flex flex-wrap items-center gap-2 py-1.5"><span className="grow">{LEAVE_KINDS[l.kind]} · {range(l)}</span><Badge s={l.status} />{l.status === "pending" && <button className="min-h-11 px-2 text-xs text-red-700" onClick={() => send({ action: "leave.cancel", id: l.id })}>Cancel</button>}</li>)}
              </ul>
            </section>
          </div>

          {admin && <WorkSettings key={JSON.stringify(data.settings)} data={data} busy={busy} send={send} />}
        </>
      )}
    </BizPage>
  );
}

function WorkSettings({ data, busy, send }: { data: Data; busy: boolean; send: (b: Record<string, unknown>) => Promise<boolean> }) {
  const [f, setF] = useState(data.settings);
  const [note, setNote] = useState("");
  async function here() {
    setNote("Finding your location...");
    const p = await position();
    if (p) setF((old) => ({ ...old, ...p }));
    setNote(p ? "Location taken. Save to keep it." : "Could not read the location. Allow location access and try again.");
  }
  return (
    <form className={`${card} grid gap-3 sm:grid-cols-3`} onSubmit={async (e) => { e.preventDefault(); setNote((await send({ action: "settings.save", ...f })) ? "Saved." : ""); }}>
      <h2 className="font-semibold sm:col-span-3">Working hours and rules</h2>
      <label className="text-xs text-muted">Work starts<input type="time" required className={input} value={f.workStart} onChange={(e) => setF({ ...f, workStart: e.target.value })} /></label>
      <label className="text-xs text-muted">Late after (minutes)<input type="number" min={0} max={180} required className={input} value={f.grace} onChange={(e) => setF({ ...f, grace: Number(e.target.value) })} /></label>
      <label className="text-xs text-muted">Annual leave (days a year)<input type="number" min={0} max={365} required className={input} value={f.quota} onChange={(e) => setF({ ...f, quota: Number(e.target.value) })} /></label>
      <label className="text-xs text-muted">Location check radius in metres (0 = off)<input type="number" min={0} max={5000} disabled={data.free} className={input} value={f.radius} onChange={(e) => setF({ ...f, radius: Number(e.target.value) })} /></label>
      <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
        <button type="button" className={quiet} disabled={data.free} onClick={here}>Use my current location as the shop</button>
        <span className="pb-3 text-xs text-muted">{data.free ? "The location check is part of the paid plans." : f.lat != null ? `Shop set at ${f.lat.toFixed(5)}, ${f.lng?.toFixed(5)}` : "Shop location not set"}</span>
      </div>
      <div className="flex items-center gap-3 sm:col-span-3"><button className={primary} disabled={busy}>Save rules</button><p role="status" className="text-sm text-brand">{note}</p></div>
    </form>
  );
}
