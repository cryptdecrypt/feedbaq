/* eslint-disable @next/next/no-img-element -- static screenshots, no optimiser needed */
"use client";
import { useEffect, useRef, useState } from "react";

// Real screens of the app, filled with invented example data.
const SLIDES: { tab: string; title: string; shots: { src: string; alt: string }[] }[] = [
  { tab: "Review inbox", title: "The urgent reviews are already on top.", shots: [{ src: "/shots/inbox.png", alt: "Review inbox with reviews marked Escalate now and Reply" }] },
  { tab: "Cashier", title: "Ring up a sale in a few taps.", shots: [{ src: "/shots/pos.png", alt: "Cashier screen with items and a cart" }] },
  { tab: "Shifts", title: "Plan the week and approve requests.", shots: [{ src: "/shots/schedule.png", alt: "Weekly shift schedule and staff requests" }] },
  { tab: "Payroll", title: "Check each payslip before you finalise.", shots: [{ src: "/shots/payroll.png", alt: "Monthly payroll screen" }] },
  { tab: "On your phone", title: "It works like an app on your phone.", shots: [{ src: "/shots/m-pos.png", alt: "Cashier on a phone" }, { src: "/shots/m-team.png", alt: "Attendance on a phone" }] },
  { tab: "Reports", title: "See what sold and what is running low.", shots: [{ src: "/shots/reports.png", alt: "Sales report screen" }] },
  { tab: "Booking and reviews", title: "Customers book and review from their phone.", shots: [{ src: "/shots/booking.png", alt: "Online booking page on a phone" }, { src: "/shots/review.png", alt: "Customer review page on a phone" }] },
  { tab: "Connectors", title: "Bring in reviews from the apps you use.", shots: [{ src: "/shots/connectors.png", alt: "List of connectors for review sources" }] },
];
const EVERY = 5000;

/** Slideshow of product screens. It moves on its own until the visitor picks a slide, pauses it or points at it. */
export function SneakPeek() {
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const touch = useRef<number | null>(null);
  const go = (n: number) => { setPlaying(false); setAt((n + SLIDES.length) % SLIDES.length); };

  useEffect(() => {
    if (!playing || held || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setAt((n) => (n + 1) % SLIDES.length), EVERY);
    return () => clearInterval(t);
  }, [playing, held]);

  const round = "flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-lg font-semibold hover:border-brand hover:text-brand";
  return (
    <section id="peek" aria-roledescription="carousel" aria-label="Sneak peek of the app" className="mx-auto max-w-5xl px-6 pb-4 pt-20">
      <div className="text-center">
        <div className="text-sm font-semibold text-brand">Sneak peek</div>
        <h2 className="mt-2 text-balance text-4xl font-bold leading-[1.1] md:text-5xl">See it before you sign up.</h2>
        <p className="mt-3 text-muted" aria-live={playing ? "off" : "polite"}>{SLIDES[at].title}</p>
      </div>
      <div
        className="mt-8 rounded-[1.6rem] bg-[var(--ink)] p-2 shadow-2xl shadow-indigo-900/20 sm:p-3"
        onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)} onPointerLeave={() => setHeld(false)}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - (touch.current ?? 0); if (Math.abs(d) > 40) go(at + (d < 0 ? 1 : -1)); }}
      >
        <div className="grid aspect-[1180/820] overflow-hidden rounded-xl bg-brand-soft">
          {SLIDES.map((s, i) => (
            <div key={s.tab} inert={i !== at} className={`flex min-h-0 items-center justify-center gap-[4%] transition-opacity duration-500 [grid-area:1/1] ${i === at ? "opacity-100" : "invisible opacity-0"}`}>
              {s.shots.map((x) => s.shots.length === 1
                ? <img key={x.src} src={x.src} alt={x.alt} width={1180} height={820} loading="lazy" className="h-full w-full object-cover object-top" />
                : <img key={x.src} src={x.src} alt={x.alt} width={390} height={780} loading="lazy" className="h-[90%] w-auto rounded-2xl border-4 border-[var(--ink)] shadow-xl" />)}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => go(at - 1)} aria-label="Previous screen" className={round}>‹</button>
        {SLIDES.map((s, i) => (
          <button key={s.tab} type="button" aria-pressed={at === i} onClick={() => go(i)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${at === i ? "bg-brand text-white" : "text-muted hover:text-brand"}`}>{s.tab}</button>
        ))}
        <button type="button" onClick={() => go(at + 1)} aria-label="Next screen" className={round}>›</button>
        <button type="button" onClick={() => setPlaying(!playing)} className="min-h-11 rounded-full px-3 text-sm font-semibold text-muted underline hover:text-brand">{playing ? "Pause" : "Play"}</button>
      </div>
      <p className="mt-2 text-center text-xs text-muted">Screens from the app, filled with example data.</p>
    </section>
  );
}
