import Link from "next/link";
import { Logo } from "./Logo";

export const UPDATED = "19 December 2026";
const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "support@feedbaq.my.id";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5"><Link href="/"><Logo /></Link><Link href="/login" className="text-sm text-muted hover:text-foreground">Sign in</Link></header>
      <main className="mx-auto max-w-3xl flex-1 px-6 pb-16">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">Last updated {UPDATED}</p>
        <div className="mt-6 space-y-5 text-sm leading-relaxed text-muted [&_h2]:mb-1 [&_h2]:mt-2 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{children}</div>
        {contact && <p className="mt-8 text-sm text-muted">Questions: <a className="text-brand" href={`mailto:${contact}`}>{contact}</a></p>}
      </main>
      <footer className="border-t border-line py-6 text-center text-xs text-muted"><Link href="/legal/privacy" className="hover:text-foreground">Privacy</Link> · <Link href="/legal/terms" className="hover:text-foreground">Terms</Link> · <Link href="/legal/refunds" className="hover:text-foreground">Refunds</Link></footer>
    </>
  );
}
