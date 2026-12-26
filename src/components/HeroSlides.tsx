"use client";
import Link from "next/link";
import { useState } from "react";
import { Phone, Tablet } from "@/components/Devices";
import { TriageBoard } from "@/components/TriageBoard";

const cta = "inline-flex min-h-12 items-center justify-center rounded-full px-6 text-[15px] font-semibold transition";
const solid = `${cta} bg-white text-brand hover:bg-indigo-50`;
const line = `${cta} border border-white/50 text-white hover:border-white hover:bg-white/10`;

const SLIDES = [
  {
    name: "Cashier", title: "One app to run your shop and bring customers back.",
    text: "Cashier, cash drawer, bookings, customers and reviews in one place. It runs in the browser on your phone, tablet or laptop.",
    more: ["/#business", "See what it does"],
    art: (
      <div className="relative pb-6 pr-10 sm:pr-16">
        <Tablet src="/shots/pos.png" alt="Feedbaq cashier screen with items and a cart" />
        <Phone src="/shots/review.png" alt="Customer review page on a phone" className="absolute -bottom-2 right-0 w-[26%]" />
      </div>
    ),
  },
  {
    name: "Bookings", title: "Let customers book you from one link.",
    text: "Share your booking page. Visits land inside your opening hours, and you charge them in one tap when they arrive.",
    more: ["/#bookings", "How bookings work"],
    art: (
      <div className="flex items-start justify-center gap-4">
        <Phone src="/shots/booking.png" alt="Online booking page on a phone" className="w-[46%] max-w-64" />
        <Phone src="/shots/review.png" alt="Customer review page on a phone" className="mt-10 w-[46%] max-w-64" />
      </div>
    ),
  },
  {
    name: "Reviews", title: "Every review, decided.",
    text: "Each new review gets a clear next step: escalate, reply, thank or ignore. Your team hears about the urgent ones first.",
    more: ["/#decisions", "See how it decides"],
    art: <div className="rounded-[2rem] bg-white p-2 text-foreground sm:p-3"><TriageBoard /></div>,
  },
] as const;

/** Visitors change slides themselves; nothing moves on a timer. */
export function HeroSlides() {
  const [at, setAt] = useState(0);
  return (
    <section aria-roledescription="carousel" aria-label="What Feedbaq does" className="mx-auto max-w-6xl px-6 pb-10 pt-12 lg:pt-16">
      <div className="grid">
        {SLIDES.map((s, i) => {
          const H = i === 0 ? "h1" : "h2";
          return (
            <div key={s.name} inert={i !== at} className={`grid content-start items-center gap-10 transition-opacity lg:content-center duration-300 [grid-area:1/1] lg:grid-cols-[1fr_1.1fr] ${i === at ? "opacity-100" : "invisible opacity-0"}`}>
              <div>
                <H className="text-[clamp(2.4rem,5.2vw,4rem)] font-bold leading-[1.02]">{s.title}</H>
                <p className="mt-5 max-w-md text-lg leading-relaxed text-white/80">{s.text}</p>
                <div className="mt-8 flex flex-wrap gap-3"><Link href="/signup" className={solid}>Start free</Link><Link href={s.more[0]} className={line}>{s.more[1]}</Link></div>
                <p className="mt-5 text-sm text-white/70">Free plan with no card. Paid plans from $7 a month.</p>
              </div>
              <div>{s.art}</div>
            </div>
          );
        })}
      </div>
      <div className="mt-8 flex justify-center gap-2">
        {SLIDES.map((s, i) => (
          <button key={s.name} type="button" aria-pressed={at === i} onClick={() => setAt(i)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${at === i ? "bg-white text-brand" : "text-white/80 hover:bg-white/10"}`}>{s.name}</button>
        ))}
      </div>
    </section>
  );
}
