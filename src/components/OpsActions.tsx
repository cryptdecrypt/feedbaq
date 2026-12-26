"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, jsonInit } from "@/lib/client";
import { SEVERITIES, SEVERITY, type Severity } from "@/lib/rewards";

const ghost = "rounded-full border border-line bg-white px-4 py-1.5 text-sm font-medium hover:border-brand disabled:opacity-50";

export function BugActions({ id }: { id: number }) {
  const router = useRouter();
  const [note, setNote] = useState(""); const [sev, setSev] = useState<Severity | "">(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  async function go(status: "in_progress" | "valid" | "rejected" | "duplicate") {
    if (status === "valid") {
      if (!sev) { setMsg("Choose a severity first."); return; }
      if (!confirm(`Confirm as valid, severity ${SEVERITY[sev].label}? The reporter's workspace gets ${SEVERITY[sev].bonus} bonus decisions (within its yearly limit). This is final.`)) return;
    }
    setBusy(true); setMsg("");
    const r = await api<{ message?: string; error?: string }>("/api/ops/bugs", jsonInit("POST", { id, status, severity: status === "valid" ? sev : null, note }));
    setBusy(false); setMsg(r.ok ? r.data.message ?? "Done." : r.data.error ?? "Failed.");
    if (r.ok) router.refresh();
  }
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <label className="block text-sm font-medium">Note to the reporter (required when not accepted; the reporter can read it)
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={600} rows={3} className="mt-1 w-full rounded-lg border border-line p-2 font-normal outline-none focus:border-brand" /></label>
      <label className="mt-3 block text-sm font-medium">Severity (for valid)
        <select value={sev} onChange={(e) => setSev(e.target.value as Severity | "")} className="mt-1 block rounded-lg border border-line bg-white px-3 py-2 font-normal">
          <option value="">Choose</option>{SEVERITIES.map((s) => <option key={s} value={s}>{SEVERITY[s].label}: {SEVERITY[s].bonus} bonus decisions</option>)}
        </select></label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => go("valid")} className="rounded-full bg-brand px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">Valid: give the reward</button>
        <button type="button" disabled={busy} onClick={() => go("in_progress")} className={ghost}>In progress</button>
        <button type="button" disabled={busy} onClick={() => go("duplicate")} className={ghost}>Duplicate</button>
        <button type="button" disabled={busy} onClick={() => go("rejected")} className={ghost}>Do not accept</button>
      </div>
      {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
    </section>
  );
}

export function CheckOrder({ id }: { id: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true); setMsg("");
    const r = await api<{ error?: string }>("/api/ops/orders", jsonInit("POST", { id }));
    setBusy(false); setMsg(r.ok ? "Checked." : r.data.error ?? "Failed."); if (r.ok) router.refresh();
  }
  return <><button type="button" disabled={busy} onClick={go} className={ghost}>{busy ? "Checking..." : "Check again"}</button>{msg && <span role="status" className="ml-2 text-xs text-muted">{msg}</span>}</>;
}
