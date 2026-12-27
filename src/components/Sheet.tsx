"use client";
import { useEffect, useRef } from "react";

const PHONE = "screen and (max-width: 1023.98px)";

/**
 * A bottom sheet on phones: swipe the handle down, tap outside or press Escape to close.
 * On desktop and in print it is invisible and the children sit where they are written.
 */
export function Sheet({ open = true, onClose, title, className = "", children }: { open?: boolean; onClose: () => void; title: string; className?: string; children: React.ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const from = useRef<number | null>(null);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const el = panel.current;
    if (!open || !el || !window.matchMedia(PHONE).matches) return;
    const before = document.activeElement as HTMLElement | null;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", esc);
    document.body.classList.add("sheet-lock");
    return () => {
      el.removeAttribute("role");
      el.removeAttribute("aria-modal");
      document.removeEventListener("keydown", esc);
      document.body.classList.remove("sheet-lock");
      before?.focus?.();
    };
  }, [open]);
  const drag = (y: number) => {
    if (from.current == null || !panel.current) return 0;
    const d = Math.max(0, y - from.current);
    panel.current.style.transform = d ? `translateY(${d}px)` : "";
    return d;
  };
  return (
    <div className={`sheet ${open ? "sheet-open" : ""} ${className}`}>
      <button type="button" className="sheet-backdrop" aria-hidden="true" tabIndex={-1} onClick={onClose} />
      <div className="sheet-panel" ref={panel} tabIndex={-1} aria-label={title}>
        <div className="sheet-grip"
          onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button")) return; from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => drag(e.clientY)}
          onPointerUp={(e) => { const d = drag(e.clientY); from.current = null; panel.current!.style.transform = ""; if (d > 80) onClose(); }}
          onPointerCancel={() => { from.current = null; panel.current!.style.transform = ""; }}>
          <span aria-hidden="true" className="sheet-bar" />
          <b>{title}</b>
          <button type="button" className="sheet-close" onClick={onClose}>Close</button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
