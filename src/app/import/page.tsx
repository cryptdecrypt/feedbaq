"use client";
import Papa from "papaparse";
import Link from "next/link";
import { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api } from "@/lib/client";

const SOURCES = [
  { v: "csv", t: "Spreadsheet (CSV)", d: "Any file with a column of review text." },
  { v: "trustpilot", t: "Trustpilot export", d: "CSV from your Trustpilot business account." },
  { v: "playstore", t: "Google Play export", d: "Reviews CSV from the Play Console." },
  { v: "appstore", t: "App Store export", d: "Reviews CSV exported from App Store Connect." },
];
const DATE_FORMATS = [["auto", "Detect (2026-12-01, 1 Dec 2026 …)"], ["dmy", "Day/Month/Year (31/12/2026)"], ["mdy", "Month/Day/Year (12/31/2026)"], ["unix", "Unix timestamp"]];
const GUESS: Record<"text" | "title" | "rating" | "date", string[]> = {
  text: ["text", "review", "content", "body", "comment", "feedback", "message", "review text", "review content", "review body", "ulasan"],
  title: ["title", "review title", "headline"],
  rating: ["rating", "score", "stars", "star rating", "review stars"],
  date: ["date", "created", "created at", "review date", "review created (utc)", "review submit date and time", "tanggal"],
};
type Map4 = { text: string; title: string; rating: string; date: string };
const STEPS = ["Choose source", "Upload file", "Match columns", "Confirm"];

export default function ImportPage() {
  const [step, setStep] = useState(0);
  const [source, setSource] = useState("csv");
  const [file, setFile] = useState<File | null>(null);
  const [cols, setCols] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [total, setTotal] = useState(0);
  const [map, setMap] = useState<Map4>({ text: "", title: "", rating: "", date: "" });
  const [dateFmt, setDateFmt] = useState("auto");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ received: number; inserted: number; duplicates: number } | null>(null);

  function pick(f: File) {
    setErr("");
    if (f.size > 5_000_000) { setErr("The file is larger than 5 MB."); return; }
    Papa.parse<Record<string, string>>(f, {
      header: true, skipEmptyLines: true,
      complete: (res) => {
        const c = res.meta.fields ?? [];
        if (!c.length || !res.data.length) { setErr("That file has no readable rows."); return; }
        const find = (k: keyof typeof GUESS) => c.find((x) => GUESS[k].includes(x.trim().toLowerCase())) ?? "";
        setFile(f); setCols(c); setRows(res.data.slice(0, 3)); setTotal(res.data.length);
        setMap({ text: find("text"), title: find("title"), rating: find("rating"), date: find("date") });
        setStep(2);
      },
      error: () => setErr("Could not read that file. Save it as CSV (UTF-8) and try again."),
    });
  }
  async function run() {
    if (!file) return;
    setBusy(true); setErr("");
    const fd = new FormData();
    fd.append("file", file); fd.append("source", source); fd.append("map", JSON.stringify(map)); fd.append("dateFormat", dateFmt);
    const r = await api<{ received: number; inserted: number; duplicates: number; error?: string }>("/api/import", { method: "POST", body: fd });
    setBusy(false);
    if (r.ok) setResult(r.data); else setErr(r.data.error ?? "Import failed");
  }
  const sel = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
  const primary = "rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40";
  const ghost = "rounded-full border border-line bg-white px-5 py-2 text-sm hover:border-brand";
  const field = (k: keyof Map4, label: string, optional?: boolean) => (
    <label key={k} className="block text-sm"><span className="mb-1 block font-medium">{label}{optional && <span className="ml-1 text-xs font-normal text-muted">optional</span>}</span>
      <select value={map[k]} onChange={(e) => setMap({ ...map, [k]: e.target.value })} className={sel}>
        <option value="">{optional ? "Do not import" : "Choose a column"}</option>
        {cols.map((c) => <option key={c} value={c}>{c}</option>)}
      </select></label>
  );

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <AppHeader active="import" />
      <div><h1 className="font-display text-3xl font-bold">Upload a file</h1>
        <p className="mt-1 text-sm text-muted">One-off upload. For reviews that keep coming, <Link href="/connectors" className="text-brand underline">connect a source</Link> instead and Feedbaq pulls them for you.</p></div>
      <ol className="flex items-center gap-2 text-sm">
        {STEPS.map((s, i) => (
          <li key={s} className="flex min-w-0 flex-1 items-center gap-2">
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs ${i < step || result ? "bg-brand text-white" : i === step ? "bg-brand-soft font-semibold text-brand ring-1 ring-brand" : "bg-white text-muted ring-1 ring-line"}`}>{i < step || result ? "✓" : i + 1}</span>
            <span className={i === step && !result ? "font-medium" : "text-muted max-sm:sr-only"}>{s}</span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-line" />}
          </li>
        ))}
      </ol>
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}

      <section className="rounded-2xl border border-line bg-white p-6 shadow-sm">
        {result ? (
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold">Import complete</h2>
            <p className="mt-2 text-sm text-muted">{result.received} read · <b className="text-foreground">{result.inserted} new</b> · {result.duplicates} already in your inbox</p>
            <div className="mt-5 flex justify-center gap-2"><Link href="/inbox" className={primary}>Go to the inbox and classify</Link>
              <button onClick={() => { setResult(null); setStep(0); setFile(null); }} className={ghost}>Import another file</button></div>
          </div>
        ) : step === 0 ? (
          <>
            <h2 className="font-display text-xl font-bold">Where do the reviews come from?</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {SOURCES.map((s) => (
                <button key={s.v} onClick={() => setSource(s.v)} className={`rounded-xl border p-4 text-left ${source === s.v ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-line hover:border-brand"}`}>
                  <div className="text-sm font-semibold">{s.t}</div><div className="mt-1 text-xs text-muted">{s.d}</div>
                </button>
              ))}
            </div>
            <div className="mt-5 flex justify-end"><button onClick={() => setStep(1)} className={primary}>Next</button></div>
          </>
        ) : step === 1 ? (
          <>
            <h2 className="font-display text-xl font-bold">Upload your file</h2>
            <label className="mt-4 flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-line p-10 text-center hover:border-brand">
              <span className="text-sm font-semibold">Choose a CSV file</span><span className="text-xs text-muted">Up to 5 MB and 5,000 reviews. UTF-8.</span>
              <input type="file" accept=".csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ""; }} />
            </label>
            <div className="mt-5 flex justify-between"><button onClick={() => setStep(0)} className={ghost}>Back</button></div>
          </>
        ) : step === 2 ? (
          <>
            <h2 className="font-display text-xl font-bold">Match your columns</h2>
            <p className="mt-1 text-sm text-muted">{file?.name} · {total} rows. We guessed the columns; correct them if needed.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {field("text", "Review text")}{field("title", "Title", true)}
              {field("rating", "Star rating", true)}{field("date", "Review date", true)}
              {map.date && <label className="block text-sm sm:col-span-2"><span className="mb-1 block font-medium">Date format</span>
                <select value={dateFmt} onChange={(e) => setDateFmt(e.target.value)} className={sel}>{DATE_FORMATS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>}
            </div>
            {map.text && (
              <div className="mt-4 overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-muted"><tr><th className="p-2">Review text</th><th className="p-2">Rating</th><th className="p-2">Date</th></tr></thead>
                  <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-line"><td className="max-w-xs truncate p-2">{(map.title ? r[map.title] + ". " : "") + r[map.text]}</td><td className="p-2">{map.rating ? r[map.rating] : "-"}</td><td className="p-2">{map.date ? r[map.date] : "-"}</td></tr>)}</tbody></table>
              </div>
            )}
            <div className="mt-5 flex justify-between"><button onClick={() => setStep(1)} className={ghost}>Back</button><button disabled={!map.text} onClick={() => setStep(3)} className={primary}>Next</button></div>
          </>
        ) : (
          <>
            <h2 className="font-display text-xl font-bold">Ready to import</h2>
            <dl className="mt-4 grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
              <dt className="text-muted">File</dt><dd>{file?.name}</dd>
              <dt className="text-muted">Source</dt><dd>{SOURCES.find((s) => s.v === source)?.t}</dd>
              <dt className="text-muted">Rows</dt><dd>{total}{total > 5000 && " (only the first 5,000 will be imported)"}</dd>
              <dt className="text-muted">Text from</dt><dd>{map.text}{map.title && ` + ${map.title}`}</dd>
              <dt className="text-muted">Rating / date</dt><dd>{map.rating || "none"} / {map.date || "none"}</dd>
            </dl>
            <p className="mt-3 text-xs text-muted">Only the review text, rating and date are stored. Names and emails in your file are not saved. Duplicates are skipped.</p>
            <div className="mt-5 flex justify-between"><button onClick={() => setStep(2)} className={ghost}>Back</button><button disabled={busy} onClick={run} className={primary}>{busy ? "Importing…" : "Import reviews"}</button></div>
          </>
        )}
      </section>
    </main>
  );
}
