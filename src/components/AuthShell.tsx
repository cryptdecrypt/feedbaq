import { HomeLink } from "./HomeLink";
import { Sticker } from "./Sticker";

/** Two-panel auth layout: form on the left, a product preview on the right (hidden on small screens). */
export function AuthShell({ children }: { children: React.ReactNode }) {
  const rows = [["#d93a2f", "Escalate now", "Charged twice and nobody answers my emails."], ["#e0a100", "Reply", "Where is my order? It has been two weeks."], ["#1f9d6b", "Thank", "Great service, the team was lovely."]];
  return (
    <div className="grid min-h-screen flex-1 lg:grid-cols-2">
      <main className="mx-auto flex w-full max-w-sm flex-col justify-center gap-6 p-6"><HomeLink />{children}
        <p className="text-center text-xs text-muted"><a className="underline" href="/legal/terms">Terms</a> · <a className="underline" href="/legal/privacy">Privacy</a> · <a className="underline" href="/legal/refunds">Refunds</a></p>
      </main>
      <aside className="mesh relative hidden items-center justify-center overflow-hidden p-10 lg:flex" aria-hidden="true">
        <div className="relative w-full max-w-md">
          <Sticker className="-top-9 right-2" arrow="down-left">One action per review</Sticker>
          <div className="space-y-3">
            {rows.map(([c, l, t]) => (
              <div key={l} className="relative overflow-hidden rounded-xl bg-white p-3 pl-4 shadow-lg">
                <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: c }} />
                <span className="mr-2 rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: `${c}1f`, color: c }}>{l}</span>
                <span className="text-sm text-slate-600">{t}</span>
              </div>
            ))}
          </div>
          <p className="mt-8 text-center font-display text-2xl font-bold text-foreground">Every review, decided.</p>
          <p className="mt-1 text-center text-sm text-muted">Free to start. No card needed.</p>
        </div>
      </aside>
    </div>
  );
}
