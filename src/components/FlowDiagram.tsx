/* eslint-disable @next/next/no-img-element -- static screenshots, no optimiser needed */
"use client";
import { useRef, useState, type ReactNode } from "react";

const Shot = ({ src, alt }: { src: string; alt: string }) => (
  <img src={src} alt={alt} width={1180} height={820} loading="lazy" className="h-full w-full object-cover object-right-top" />
);
const Line = ({ tone = "bg-white", children }: { tone?: string; children: ReactNode }) => <div className={`rounded-xl p-3 shadow-sm ${tone}`}>{children}</div>;
const Gone = ({ children }: { children: ReactNode }) => <span className="rounded bg-[var(--ink)] px-1.5 text-xs font-semibold text-white">{children}</span>;
const demo = "mesh-soft flex h-full flex-col justify-center gap-3 p-5 text-sm";

const STEPS: { t: string; d: string; href: string; go: string; visual: ReactNode }[] = [
  { t: "Connect", d: "Link a Google Form or Sheet, or use the API. Reviews are pulled hourly, daily or weekly.", href: "#product-connect", go: "See the connectors",
    visual: <Shot src="/shots/connectors.png" alt="Connectors screen listing Google Sheets, App Store, Google Play and Trustpilot" /> },
  { t: "Redact", d: "Emails, phone numbers, cards and tokens are removed before text leaves.", href: "/legal/privacy", go: "Read the privacy policy",
    visual: <div className={demo}><Line>“Call me on +1 555 0134 or mail ana@example.com, I was charged twice.”</Line><div className="text-center text-muted" aria-label="becomes">↓</div><Line>“Call me on <Gone>phone</Gone> or mail <Gone>email</Gone>, I was charged twice.”</Line></div> },
  { t: "Decide", d: "AI reads mood, urgency and risk of losing the customer, then picks one action.", href: "#decisions", go: "See the six actions",
    visual: <Shot src="/shots/inbox.png" alt="Review inbox with reviews marked Escalate now and Reply" /> },
  { t: "Alert", d: "Urgent ones go to Telegram, Slack or Discord at once. The queue is sorted by urgency.", href: "#product-alerts", go: "See how alerts work",
    visual: <div className={demo}><Line><b className="text-[var(--d-escalate)]">Escalate now</b><br />Charged twice and nobody answers my messages.</Line><div className="flex gap-2">{["Telegram", "Slack", "Discord"].map((x) => <span key={x} className="rounded-full border border-line bg-white px-3 py-1 font-semibold">{x}</span>)}</div></div> },
  { t: "Follow up", d: "Give each review an owner, a status and notes.", href: "#product-team", go: "See team tools",
    visual: <div className={demo}><Line>Booked for 9:00, seen at 10:30.</Line><Line><span className="flex justify-between"><span>Owner</span><b>Front desk</b></span></Line><Line><span className="flex justify-between"><span>Status</span><b className="text-[var(--d-thank)]">Done</b></span></Line><Line>Note: called back, offered a free add-on.</Line></div> },
];

/** The review pipeline as a 3D slideshow. A side card comes to the front; the front card links to the matching part of the site. */
export function FlowDiagram() {
  const [at, setAt] = useState(0);
  const touch = useRef<number | null>(null);
  const go = (n: number) => setAt((n + STEPS.length) % STEPS.length);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  // Focus follows the step, or a key pressed on a card link would drop focus when that card turns inert.
  const step = (d: number) => { const n = (at + d + STEPS.length) % STEPS.length; setAt(n); tabs.current[n]?.focus({ preventScroll: true }); };
  const round = "flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-lg font-semibold hover:border-brand hover:text-brand";

  return (
    <div aria-roledescription="carousel" aria-label="What happens to a review"
      onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
      <ol className="grid overflow-hidden py-4 [perspective:1400px]"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - (touch.current ?? 0); if (Math.abs(d) > 40) go(at + (d < 0 ? 1 : -1)); }}>
        {STEPS.map((s, i) => {
          const off = i - at, on = off === 0, far = Math.abs(off) > 2;
          return (
            <li key={s.t} className={`relative mx-auto w-[min(100%,32rem)] overflow-hidden rounded-3xl border border-line bg-white shadow-2xl shadow-indigo-900/15 transition-[transform,opacity] duration-300 ease-out [grid-area:1/1] motion-reduce:transition-none ${far ? "pointer-events-none" : ""}`}
              style={{ transform: `translateX(${off * 58}%) translateZ(${Math.abs(off) * -220}px) rotateY(${Math.sign(off) * -34}deg)`, opacity: far ? 0 : 1, filter: `brightness(${1 - Math.abs(off) * 0.07})`, zIndex: STEPS.length - Math.abs(off) }}>
              <div inert={!on}>
                <div className="h-64 overflow-hidden border-b border-line bg-brand-soft">{s.visual}</div>
                <div className="p-5">
                  <h3 className="text-xl font-bold"><span className="mr-2 text-brand">{i + 1}</span>{s.t}</h3>
                  <p className="mt-1 min-h-[3lh] text-[15px] leading-relaxed text-muted sm:min-h-[2lh]">{s.d}</p>
                  {/* A repeat click on the same hash fires no hashchange, so send one. */}
                  <a href={s.href} onClick={() => location.hash === s.href && window.dispatchEvent(new Event("hashchange"))}
                    className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand after:absolute after:inset-0 hover:underline">{s.go} →</a>
                </div>
              </div>
              {!on && <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => go(i)} className="absolute inset-0 cursor-pointer" />}
            </li>
          );
        })}
      </ol>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => go(at - 1)} aria-label="Previous step" className={round}>‹</button>
        {STEPS.map((s, i) => (
          <button key={s.t} ref={(el) => { tabs.current[i] = el; }} type="button" aria-pressed={at === i} onClick={() => go(i)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${at === i ? "bg-brand text-white" : "text-muted hover:text-brand"}`}>{s.t}</button>
        ))}
        <button type="button" onClick={() => go(at + 1)} aria-label="Next step" className={round}>›</button>
      </div>
      <p className="mt-2 text-center text-xs text-muted">Screens from the app and examples with invented data.</p>
    </div>
  );
}
