"use client";
import { useState } from "react";

const TEXT = "I use Feedbaq to decide what to do with customer reviews. Sign up with my link and we both get bonus decisions.";
const btn = "rounded-full border border-line bg-white px-3 py-1 text-xs font-medium hover:border-brand hover:text-brand";

/** Referral link with copy and social share buttons. Plain share URLs, so no third-party scripts run here. */
export function ReferralShare({ url }: { url: string }) {
  const [note, setNote] = useState("");
  const u = encodeURIComponent(url), t = encodeURIComponent(TEXT);
  const links = [
    ["WhatsApp", `https://wa.me/?text=${t}%20${u}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ["X", `https://twitter.com/intent/tweet?text=${t}&url=${u}`],
    ["Telegram", `https://t.me/share/url?url=${u}&text=${t}`],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
  ];
  async function copy() {
    try { await navigator.clipboard.writeText(url); setNote("Copied"); }
    catch { setNote("Select the link and copy it"); }
    setTimeout(() => setNote(""), 3000);
  }
  async function share() {
    if (!navigator.share) return copy();
    await navigator.share({ title: "Feedbaq", text: TEXT, url }).catch(() => {});
  }
  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <input readOnly value={url} aria-label="Your invite link" onFocus={(e) => e.currentTarget.select()} className="w-full rounded-lg border border-line bg-slate-50 px-3 py-1.5 text-xs" />
        <button type="button" onClick={copy} className="shrink-0 rounded-full bg-brand px-4 py-1.5 text-xs font-medium text-white">Copy</button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {links.map(([name, href]) => <a key={name} href={href} target="_blank" rel="noopener noreferrer" className={btn}>{name}</a>)}
        <button type="button" onClick={share} className={btn}>More…</button>
        <span role="status" className="text-xs text-green-700">{note}</span>
      </div>
    </div>
  );
}
