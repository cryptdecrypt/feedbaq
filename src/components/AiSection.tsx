import { Reveal } from "@/components/Reveal";

/** What the AI does, shown with one worked example each. The examples are labelled as examples. */
export function AiSection() {
  const card = "flex flex-col rounded-3xl border border-line bg-white p-6 shadow-md shadow-indigo-900/5";
  const box = "mt-5 space-y-2 rounded-2xl bg-slate-50 p-4 text-sm";
  const tag = "inline-block rounded-full px-2 py-0.5 text-xs font-semibold";
  return (
    <section id="ai" className="mx-auto max-w-6xl px-6 py-20">
      <Reveal className="mx-auto max-w-2xl text-center">
        <div className="text-sm font-semibold text-brand">Your AI assistant for reviews</div>
        <h2 className="mt-2 text-balance text-4xl font-bold leading-[1.1] md:text-5xl">It reads. It ranks. It drafts. You decide.</h2>
        <p className="mt-3 text-muted">You should not have to read fifty reviews to find the one that is about to cost you a customer.</p>
      </Reveal>
      <Reveal className="mt-12 grid gap-5 lg:grid-cols-3">
        <div className={card}>
          <h3 className="text-xl font-bold">Spots who you may lose</h3>
          <p className="mt-2 text-[15px] text-muted">AI reads every review for mood, urgency and signs the customer will not come back, then puts the serious ones on top.</p>
          <div className={box}>
            <p className="italic">“Charged twice and nobody answers. Last time I come here.”</p>
            <p><span className={`${tag} bg-red-100 text-red-800`}>Escalate now</span> <span className="text-muted">Urgent · likely to leave</span></p>
          </div>
        </div>
        <div className={card}>
          <h3 className="text-xl font-bold">Writes your first reply</h3>
          <p className="mt-2 text-[15px] text-muted">A polite draft in the customer&apos;s own language. You edit it and send it yourself: nothing goes out on its own.</p>
          <div className={box}>
            <p className="italic">“Tuve que esperar 40 minutos.”</p>
            <p><span className={`${tag} bg-emerald-100 text-emerald-800`}>Draft</span> Gracias por avisarnos y disculpe la espera. Por favor, contáctenos para poder ayudarle.</p>
          </div>
        </div>
        <div className={card}>
          <h3 className="text-xl font-bold">Shows what to fix first</h3>
          <p className="mt-2 text-[15px] text-muted">AI tags each review with your topics, so a problem that keeps coming back is hard to miss.</p>
          <div className={box}>
            {[["Waiting time", "w-full"], ["Staff and service", "w-1/2"], ["Cleanliness", "w-1/4"]].map(([t, w]) => (
              <div key={t}><div className="flex justify-between text-xs font-semibold"><span>{t}</span></div><div className="mt-1 h-2 rounded-full bg-slate-200"><div className={`h-2 rounded-full bg-brand ${w}`} /></div></div>
            ))}
          </div>
        </div>
      </Reveal>
      <p className="mt-6 text-center text-sm text-muted">Examples. Emails, phone numbers and card numbers are removed before AI reads a review.</p>
    </section>
  );
}
