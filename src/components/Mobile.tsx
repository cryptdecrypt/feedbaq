"use client";
import { useEffect, useState } from "react";

/** The one main action of a page, floating above the tab bar on phones. */
export function Fab({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="fab" aria-label={label} title={label} onClick={onClick}><span aria-hidden="true">+</span></button>;
}

/** Grey blocks in the shape of a list while the first answer is on its way. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="w-full space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2 rounded-2xl border border-line bg-white p-4 motion-safe:animate-pulse">
          <div className="h-4 w-2/5 rounded bg-slate-200" />
          <div className="h-3 w-4/5 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

/**
 * Pull down at the top of the page to reload. Only when installed on the home screen,
 * where the browser's own gesture is missing or switched off.
 */
export function PullToRefresh() {
  const [pull, setPull] = useState(0);
  useEffect(() => {
    if (!window.matchMedia("(display-mode: standalone)").matches) return;
    let from: number | null = null, d = 0;
    const start = (e: TouchEvent) => {
      const busy = window.scrollY > 0 || document.body.classList.contains("sheet-lock") || (e.target as HTMLElement).closest("input, textarea, select, .overflow-auto, .overflow-y-auto");
      from = busy ? null : e.touches[0].clientY;
      d = 0;
    };
    const move = (e: TouchEvent) => { if (from != null) { d = Math.max(0, (e.touches[0].clientY - from) / 2); setPull(Math.min(d, 90)); } };
    const end = () => { if (from != null && d > 70) window.location.reload(); else setPull(0); from = null; };
    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchmove", move, { passive: true });
    document.addEventListener("touchend", end);
    return () => { document.removeEventListener("touchstart", start); document.removeEventListener("touchmove", move); document.removeEventListener("touchend", end); };
  }, []);
  if (!pull) return null;
  return <p role="status" className="pointer-events-none fixed inset-x-0 z-50 m-0! text-center lg:hidden" style={{ top: pull }}><span className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-brand shadow-lg">{pull > 70 ? "Release to refresh" : "Pull to refresh"}</span></p>;
}
