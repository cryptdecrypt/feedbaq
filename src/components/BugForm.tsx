"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BUG, CATEGORY } from "@/lib/rewards";

const field = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal outline-none focus:border-brand";
const lab = "block text-sm font-medium";
const Hint = ({ children }: { children: React.ReactNode }) => <span className="block text-xs font-normal text-muted">{children}</span>;

export function BugForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [done, setDone] = useState(""); const [device, setDevice] = useState("");
  useEffect(() => { Promise.resolve().then(() => setDevice(`${navigator.userAgent} | screen ${window.innerWidth}x${window.innerHeight}`.slice(0, 300))); }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg("");
    const fd = new FormData(e.currentTarget), file = fd.get("file");
    if (file instanceof File && file.size > BUG.maxFileBytes) { setMsg("The screenshot can be at most 4 MB."); return; }
    setBusy(true);
    const r = await fetch("/api/bugs", { method: "POST", body: fd }).catch(() => null);
    const j = ((await r?.json().catch(() => null)) ?? {}) as { id?: number; error?: string };
    setBusy(false);
    if (r?.ok) { setDone(String(j.id)); router.refresh(); } else setMsg(j.error ?? "Could not send the report. Your text is still here, please try again.");
  }

  if (done) return (
    <div role="status" className="rounded-2xl border border-line bg-white p-5 text-sm">
      <p className="font-semibold">We received report #{done}. Thank you!</p>
      <p className="mt-1 text-muted">We check it first. The result is sent to your email and shown in your reports below.</p>
      <button type="button" onClick={() => setDone("")} className="mt-3 rounded-full border border-line px-4 py-1.5 font-medium hover:border-brand">Report another bug</button>
    </div>
  );
  return (
    <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-line bg-white p-5">
      <label className={lab}>Category
        <select name="category" required defaultValue="" className={field}><option value="" disabled>Choose</option>{Object.entries(CATEGORY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className={lab}>Short title<input name="title" required minLength={8} maxLength={120} placeholder="e.g. CSV import stops at the second file" className={field} /></label>
      <label className={lab}>Page or address (URL)<input name="page" required maxLength={300} placeholder="e.g. Connectors, or the address from your browser" className={field} /></label>
      <label className={lab}>Steps to repeat the bug<Hint>Write them in order so we can try it ourselves. Leave out customer names and review text.</Hint><textarea name="steps" required minLength={20} maxLength={4000} rows={5} placeholder={"1. Open ...\n2. Click ...\n3. See ..."} className={field} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={lab}>What should happen<textarea name="expected" required minLength={5} maxLength={1500} rows={3} className={field} /></label>
        <label className={lab}>What happens instead<textarea name="actual" required minLength={5} maxLength={1500} rows={3} className={field} /></label>
      </div>
      <label className={lab}>How it affects you (optional)<textarea name="impact" maxLength={1500} rows={2} className={field} /></label>
      <label className={lab}>Device and browser<Hint>Filled in automatically. Change it if the bug is on another device.</Hint><input name="device" maxLength={300} value={device} onChange={(e) => setDevice(e.target.value)} className={field} /></label>
      <label className={lab}>Screenshot (optional)<Hint>PNG or JPG, at most 4 MB. Cover personal data first.</Hint><input type="file" name="file" accept="image/png,image/jpeg" className={field} /></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="agree" value="yes" required className="mt-0.5 h-4 w-4 shrink-0" />I read the rules above. I did not access other people&apos;s data or disrupt the service.</label>
      {msg && <p role="alert" className="text-sm text-red-700">{msg}</p>}
      <button disabled={busy} className="w-fit rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">{busy ? "Sending..." : "Send report"}</button>
    </form>
  );
}
