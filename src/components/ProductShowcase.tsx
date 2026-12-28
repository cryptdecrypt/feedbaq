"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

const Row = ({ c, tag, children, i }: { c: string; tag: string; children: ReactNode; i: number }) => (
  <div className="pop flex items-center gap-3 rounded-xl bg-white p-3 text-sm shadow-md shadow-indigo-900/5" style={{ animationDelay: `${i * 90}ms` }}>
    <span className="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: `color-mix(in srgb, ${c} 14%, white)`, color: `color-mix(in srgb, ${c} 75%, black)` }}>{tag}</span>
    <span className="text-slate-600">{children}</span>
  </div>
);
const BLUE = "var(--d-idea)", GREEN = "var(--d-thank)", RED = "var(--d-escalate)", AMBER = "var(--d-reply)", GREY = "var(--d-none)";

const ITEMS: { key: string; name: string; line: string; icon: string; demo: ReactNode }[] = [
  { key: "inbox", name: "AI review inbox", line: "AI gives every review a next step and puts the urgent ones first.", icon: "M4 5h16v10h-5l-2 3h-2l-2-3H4z",
    demo: <><Row i={0} c={RED} tag="Escalate">Charged twice and nobody answers.</Row><Row i={1} c={AMBER} tag="Reply">Booked for 9:00, seen at 10:30.</Row><Row i={2} c={BLUE} tag="Idea">Would love Sunday hours.</Row><Row i={3} c={GREEN} tag="Thank">Friendly staff, will be back.</Row></> },
  { key: "staff", name: "Attendance and shifts", line: "Clock in, leave, weekly shifts, swaps, overtime, claims and loans, with your approval.", icon: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
    demo: <><Row i={0} c={GREEN} tag="Clock in">Sari, 08:58, on time</Row><Row i={1} c={AMBER} tag="Swap">Budi asks to swap Friday with Sari</Row><Row i={2} c={BLUE} tag="Overtime">2 hours, waiting for approval</Row></> },
  { key: "payroll", name: "Payroll and branches", line: "Monthly payslips from your own records, and a sales total for each branch. Paid plans.", icon: "M3 7h18v10H3zM3 11h18",
    demo: <><Row i={0} c={BLUE} tag="Payslip">Salary, overtime, claims and loan repayment</Row><Row i={1} c={AMBER} tag="Check">You confirm the amount before it is final</Row><Row i={2} c={GREEN} tag="Branch">Sales and clock-in per location</Row></> },
  { key: "connect", name: "Connectors and import", line: "Pull reviews on a schedule, upload a CSV or push them with the API.", icon: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    demo: <><Row i={0} c={GREEN} tag="Sheet">Google Form or Sheet, checked on your schedule</Row><Row i={1} c={BLUE} tag="API">Push from your booking tool or store</Row><Row i={2} c={AMBER} tag="CSV">Upload an export once</Row></> },
  { key: "topics", name: "Topics and rules", line: "AI tags reviews with your own topics. Simple rules assign the urgent ones.", icon: "M5 7h14M5 12h14M5 17h9",
    demo: <><Row i={0} c={BLUE} tag="Topic">Waiting time</Row><Row i={1} c={BLUE} tag="Topic">Staff and service</Row><Row i={2} c={RED} tag="Rule">Very urgent reviews go to the owner.</Row></> },
  { key: "draft", name: "AI reply drafts", line: "Start each answer from a draft in the language of the review.", icon: "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3",
    demo: <><Row i={0} c={AMBER} tag="Review">My order arrived two days late.</Row><Row i={1} c={GREEN} tag="Draft">Sorry for the delay. Please contact us so we can look into it.</Row></> },
  { key: "alerts", name: "Alerts and API", line: "Send urgent reviews to Telegram, Slack or Discord and connect your own tools.", icon: "M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4",
    demo: <><Row i={0} c={RED} tag="Alert">New escalation posted to your team channel</Row><Row i={1} c={BLUE} tag="API">GET your reviews and next steps into your own dashboard</Row></> },
  { key: "team", name: "Team and audit", line: "Roles, a record of who did what, and unlimited seats on paid plans.", icon: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 100-5M18 14c2 .4 3 2 3 4",
    demo: <><Row i={0} c={BLUE} tag="Admin">Manages rules, team and billing</Row><Row i={1} c={GREEN} tag="Editor">Handles reviews and drafts replies</Row><Row i={2} c={GREY} tag="Audit">Actions are recorded with name and time</Row></> },
  { key: "refer", name: "Referrals", line: "Invite a business and you both get bonus reviews.", icon: "M12 8v13M4 12h16v9H4zM3 8h18v4H3zM12 8c-2-5-7-3-4 0M12 8c2-5 7-3 4 0",
    demo: <><Row i={0} c={BLUE} tag="1">Copy your invite link or share it</Row><Row i={1} c={AMBER} tag="2">Your friend analyzes a first review</Row><Row i={2} c={GREEN} tag="3">Both workspaces receive the bonus</Row></> },
  { key: "bugs", name: "Bug rewards", line: "Report a bug from the app and earn bonus reviews when it is confirmed.", icon: "M9 8a3 3 0 016 0M8 8h8v6a4 4 0 01-8 0zM4 9l4 2M4 15h4M5 20l4-3M20 9l-4 2M20 15h-4M19 20l-4-3",
    demo: <><Row i={0} c={AMBER} tag="Report">Describe the bug, add a screenshot</Row><Row i={1} c={BLUE} tag="Review">We check and confirm it</Row><Row i={2} c={GREEN} tag="Reward">Bonus reviews are added</Row></> },
  { key: "pos", name: "Point of sale", line: "Ring up a sale, keep stock in step and send the receipt on WhatsApp with a review link.", icon: "M5 10h14v10H5zM8 10V4h8v6M9 17h6",
    demo: <><Row i={0} c={BLUE} tag="Cart">2 x Iced coffee, 1 x Toast</Row><Row i={1} c={AMBER} tag="Pay">Cash, card, transfer or QR, recorded</Row><Row i={2} c={GREEN} tag="After">Receipt sent with a review link</Row></> },
  { key: "bookings", name: "Bookings and customers", line: "Take bookings online, avoid double bookings and see what each customer spent.", icon: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
    demo: <><Row i={0} c={BLUE} tag="Online">Haircut, Saturday 10:00</Row><Row i={1} c={AMBER} tag="Check">Warns when two bookings overlap</Row><Row i={2} c={GREEN} tag="Remind">One tap to remind on WhatsApp</Row></> },
];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/** Clickable product explorer: pick a product, see an example of it on a panel that tilts with the pointer. */
export function ProductShowcase() {
  const [on, setOn] = useState(0);
  const [auto, setAuto] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setOn((n) => (n + 1) % ITEMS.length), 4500);
    return () => clearInterval(t);
  }, [auto]);

  // The header menu links to /#product-<key>: select that product and bring the explorer into view.
  useEffect(() => {
    const open = () => {
      const i = ITEMS.findIndex((x) => `#product-${x.key}` === window.location.hash);
      if (i < 0) return;
      setAuto(false);
      setOn(i);
      document.getElementById("products")?.scrollIntoView();
    };
    const t = setTimeout(open, 0);
    window.addEventListener("hashchange", open);
    return () => { clearTimeout(t); window.removeEventListener("hashchange", open); };
  }, []);

  function pick(i: number, focus = false) {
    setAuto(false);
    setOn(i);
    if (focus) tabs.current[i]?.focus();
  }
  function tilt(e: PointerEvent<HTMLDivElement>) {
    const el = stage.current;
    if (!el || e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    el.style.transform = `rotateY(${((e.clientX - r.left) / r.width - 0.5) * 10}deg) rotateX(${((e.clientY - r.top) / r.height - 0.5) * -10}deg)`;
  }
  const item = ITEMS[on];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr] lg:items-start">
      <div role="tablist" aria-label="Products" aria-orientation="vertical" className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        {ITEMS.map((x, i) => (
          <button key={x.key} ref={(el) => { tabs.current[i] = el; }} id={`tab-${x.key}`} role="tab" type="button" aria-selected={i === on} aria-controls="product-panel" tabIndex={i === on ? 0 : -1}
            onClick={() => pick(i)}
            onKeyDown={(e) => {
              const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
              if (step) { e.preventDefault(); pick((i + step + ITEMS.length) % ITEMS.length, true); }
            }}
            className={`flex min-h-12 items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${i === on ? "border-brand bg-brand text-white shadow-lg shadow-indigo-600/25" : "border-line bg-white hover:border-brand hover:text-brand"}`}>
            <Icon d={x.icon} />{x.name}
          </button>
        ))}
      </div>
      <div className="[perspective:1200px]" onPointerEnter={() => setAuto(false)} onPointerMove={tilt} onPointerLeave={() => { if (stage.current) stage.current.style.transform = ""; }}>
        <div ref={stage} id="product-panel" role="tabpanel" aria-labelledby={`tab-${item.key}`} className="mesh-soft flex min-h-[26rem] flex-col rounded-[2rem] border border-white p-5 shadow-2xl shadow-indigo-900/10 transition-transform duration-200 ease-out sm:p-8">
          <div className="text-xs font-semibold text-muted">Example</div>
          <h3 className="mt-1 text-2xl font-bold">{item.name}</h3>
          <p className="mt-2 text-muted">{item.line}</p>
          <div key={item.key} className="my-6 space-y-3">{item.demo}</div>
          <Link href="/signup" className="mt-auto inline-flex min-h-11 items-center self-start rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-dark">Try it free →</Link>
        </div>
      </div>
    </div>
  );
}
