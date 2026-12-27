"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { QUICK, TOPICS, reply, type Lang } from "@/lib/assistant";

type Msg = { me?: boolean; ai?: boolean; text: string; links?: [string, string][] };
// Pages of a shop's own customers, and screens where the bubble would cover till or booking buttons.
const HIDDEN = /^\/(r|b|ops|pos|bookings|checkout)(\/|$)/;

/** On app.<domain>, links to the homepage go to the bare domain; "/" there is the inbox. */
const href = (h: string) => (h.startsWith("/#") && window.location.hostname.startsWith("app.") ? `https://${window.location.host.slice(4)}${h}` : h);

export function AssistantWidget() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const asked = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Show the newest question at the top, so its answer is read from the first word.
  useEffect(() => { if (box.current && asked.current) box.current.scrollTop = asked.current.offsetTop - 8; }, [msgs, open]);
  // The phone menu in the app opens the chat, where the floating button is hidden.
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("baqi:open", show);
    return () => window.removeEventListener("baqi:open", show);
  }, []);
  if (HIDDEN.test(path)) return null;

  const i = lang === "id" ? 1 : 0;
  function toggle() {
    if (!open && !msgs.length && navigator.language.startsWith("id")) setLang("id");
    setOpen(!open);
  }
  async function send(message: string) {
    if (message.length < 2 || busy) return;
    setMsgs((m) => [...m, { me: true, text: message }]); setText(""); setBusy(true);
    const r = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { answer?: string; ai?: boolean; links?: [string, string][]; error?: string } | null;
    setMsgs((m) => [...m, { text: j?.answer ?? j?.error ?? "Connection lost. Try again.", links: j?.links, ai: j?.ai }]);
    setBusy(false);
    input.current?.focus();
  }

  return (
    <div className="baqi pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3 print:hidden" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      {open && (
        <section aria-label="Baqi, the Feedbaq assistant" className="pointer-events-auto flex h-[min(34rem,calc(100dvh-6.5rem))] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-line bg-white text-foreground shadow-2xl shadow-indigo-900/20">
          <header className="flex items-center justify-between gap-3 bg-[var(--ink)] px-4 py-3 text-white">
            <div><p className="font-display text-base font-bold leading-tight">Baqi</p><p className="text-xs text-white/70">{["Feedbaq assistant: plans, features, support", "Asisten Feedbaq: paket, fitur, bantuan"][i]}</p></div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-xl hover:bg-white/10">×</button>
          </header>
          <div ref={box} className="relative flex-1 space-y-3 overflow-y-auto p-4 text-sm" aria-live="polite">
            <p className="max-w-[90%] rounded-2xl rounded-bl-sm bg-brand-soft px-3 py-2">{["Hi, I am Baqi! Ask me about Feedbaq, or pick a question. Please do not type passwords or personal details.", "Halo, saya Baqi! Tanya soal Feedbaq, atau pilih pertanyaan. Jangan ketik kata sandi atau data pribadi."][i]}</p>
            {msgs.map((m, k) => (
              <div key={k} ref={m.me && !msgs.slice(k + 1).some((x) => x.me) ? asked : undefined} className={m.me ? "flex justify-end" : ""}>
                <div className={`max-w-[90%] break-words rounded-2xl px-3 py-2 leading-relaxed ${m.me ? "rounded-br-sm bg-brand text-white" : "rounded-bl-sm bg-brand-soft"}`}>
                  <p>{m.text}</p>
                  {m.ai && <p className="mt-1 text-[11px] text-muted">{["Written by AI. Check important details.", "Ditulis AI. Cek lagi hal yang penting."][i]}</p>}
                  {!!m.links?.length && <p className="mt-2 flex flex-wrap gap-2">{m.links.map(([label, h]) => <a key={h} href={href(h)} {...(h.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="rounded-full border border-brand bg-white px-3 py-1.5 text-xs font-semibold text-brand">{label}</a>)}</p>}
                </div>
              </div>
            ))}
            {busy && <p className="text-xs text-muted">{["Writing the answer, this can take up to a minute...", "Sedang menulis jawaban, bisa sampai satu menit..."][i]}</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              {QUICK.map((key) => <button key={key} type="button" onClick={() => setMsgs((m) => [...m, { me: true, text: TOPICS[key].q[i] }, { text: reply(key, lang).answer, links: reply(key, lang).links }])} className="rounded-full border border-line px-3 py-1.5 text-left text-xs font-medium hover:border-brand hover:text-brand">{TOPICS[key].q[i]}</button>)}
            </div>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(text.trim()); }} className="flex gap-2 border-t border-line p-3">
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label={["Your question", "Pertanyaan Anda"][i]} placeholder={["Type your question...", "Tulis pertanyaan..."][i]} className="min-w-0 flex-1 rounded-full border border-line px-4 py-2 text-base outline-none focus:border-brand" />
            <button disabled={busy || text.trim().length < 2} className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">{["Send", "Kirim"][i]}</button>
          </form>
        </section>
      )}
      <button type="button" onClick={toggle} aria-expanded={open} aria-label={open ? "Close chat" : "Open chat"} className="baqi-button pointer-events-auto grid h-14 w-14 place-items-center rounded-full bg-brand text-white shadow-xl shadow-indigo-900/30 transition-transform hover:scale-105 motion-reduce:transition-none">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{open ? <path d="M6 6l12 12M18 6L6 18" /> : <><path d="M21 12a8 8 0 0 1-8 8H4l2.2-2.9A8 8 0 1 1 21 12z" /><path d="M9 11h.01M13 11h.01M17 11h.01" /></>}</svg>
      </button>
    </div>
  );
}
