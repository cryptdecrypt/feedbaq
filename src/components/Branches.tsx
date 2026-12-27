"use client";
import Link from "next/link";
import { useState } from "react";
import { api, jsonInit } from "@/lib/client";

export type Branch = { id: number; name: string; address: string | null; lat: number | null; lng: number | null; radius: number };
const blank = { id: 0, name: "", address: "", radius: 0, lat: null as number | null, lng: null as number | null };

/** The shop's other locations. Products and stock are shared; sales and clock-in follow the employee's branch. */
export function Branches({ list, free, reload }: { list: Branch[]; free: boolean; reload: () => void }) {
  const [f, setF] = useState(blank);
  const [msg, setMsg] = useState("");
  async function send(body: Record<string, unknown>) {
    const r = await api<{ error?: string }>("/api/biz/x", jsonInit("POST", body));
    setMsg(r.ok ? "Saved." : r.data.error ?? "Failed");
    if (r.ok) { setF(blank); reload(); }
  }
  const here = () => {
    setMsg("Finding your location...");
    navigator.geolocation?.getCurrentPosition((p) => { setF((old) => ({ ...old, lat: p.coords.latitude, lng: p.coords.longitude })); setMsg("Location taken. Save to keep it."); }, () => setMsg("Could not read the location."), { enableHighAccuracy: true, timeout: 10_000 });
  };
  const input = "mt-0.5 block min-h-11 w-full rounded-lg border border-line bg-white px-3 text-base outline-none focus:border-brand sm:text-sm";
  const btn = "min-h-11 rounded-full border border-line px-4 text-sm hover:border-brand";
  return (
    <section className="space-y-3 rounded-2xl border border-line bg-white p-5 shadow-sm">
      <h2 className="font-semibold">Branches</h2>
      {free ? <p className="text-sm text-muted">Branches are part of the paid plans. <Link href="/billing" className="font-semibold text-brand underline">See plans</Link></p> : (
        <>
          <p className="text-xs text-muted">The main shop is in your Business profile. Add other locations here, then choose one under each employee&apos;s details.</p>
          <ul className="divide-y divide-line text-sm">
            {list.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="grow"><b>{b.name}</b>{b.address && <span className="text-muted"> · {b.address}</span>}{b.radius > 0 && <span className="text-muted"> · clock-in within {b.radius} m</span>}</span>
                <button type="button" className="min-h-11 px-2 text-xs text-brand" onClick={() => setF({ ...b, address: b.address ?? "" })}>Edit</button>
                <button type="button" className="min-h-11 px-2 text-xs text-red-700" onClick={() => window.confirm(`Delete the branch "${b.name}"? Its employees move to the main shop.`) && send({ action: "branch.delete", id: b.id })}>Delete</button>
              </li>
            ))}
          </ul>
          <form className="grid gap-2 sm:grid-cols-3 sm:items-end" onSubmit={(e) => { e.preventDefault(); send({ action: "branch.save", ...f, id: f.id || undefined }); }}>
            <label className="text-xs text-muted">Branch name<input required maxLength={60} className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
            <label className="text-xs text-muted">Address<input maxLength={200} className={input} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></label>
            <label className="text-xs text-muted">Clock-in radius in metres (0 = off)<input type="number" min={0} max={5000} className={input} value={f.radius} onChange={(e) => setF({ ...f, radius: Number(e.target.value) })} /></label>
            <div className="flex flex-wrap gap-2 sm:col-span-3">
              <button type="button" className={btn} onClick={here}>Use my current location</button>
              <button className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark">{f.id ? "Save branch" : "Add branch"}</button>
              {f.id > 0 && <button type="button" className={btn} onClick={() => setF(blank)}>Cancel</button>}
              <span className="self-center text-xs text-muted">{f.lat != null ? `Set at ${f.lat.toFixed(5)}, ${f.lng?.toFixed(5)}` : "Location not set"}</span>
            </div>
          </form>
        </>
      )}
      {msg && <p role="status" className="text-sm text-brand">{msg}</p>}
    </section>
  );
}
