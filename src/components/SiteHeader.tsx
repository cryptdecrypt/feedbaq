import Link from "next/link";
import { Logo } from "./Logo";
import { HeaderAuth } from "./HeaderAuth";

const link = "hover:text-foreground";

const PRODUCTS = [["inbox", "Decision inbox"], ["connect", "Connectors and import"], ["topics", "Topics and rules"], ["draft", "AI reply drafts"], ["alerts", "Alerts and API"], ["team", "Team and audit"], ["refer", "Referrals"], ["bugs", "Bug rewards"], ["pos", "Point of sale"], ["bookings", "Bookings and customers"], ["staff", "Attendance and shifts"], ["payroll", "Payroll and branches"]].map(([k, n]) => [n, `/#product-${k}`]);

/** Opens on hover and on keyboard focus. The label itself stays a normal link for touch screens. */
function Menu({ label, href, items, cols = "w-56" }: { label: string; href: string; items: string[][]; cols?: string }) {
  return (
    <div className="group relative">
      <Link href={href} className={`${link} inline-flex items-center gap-1`}>{label}<svg viewBox="0 0 12 12" className="h-3 w-3 transition-transform group-hover:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2 4l4 4 4-4" /></svg></Link>
      <div className="invisible absolute left-1/2 top-full -translate-x-1/2 pt-4 opacity-0 transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
        <ul className={`${cols} rounded-2xl border border-line bg-white p-2 shadow-xl shadow-indigo-900/10`}>
          {items.map(([n, h]) => <li key={h}><a href={h} className="block rounded-lg px-3 py-2 text-sm hover:bg-brand-soft hover:text-brand">{n}</a></li>)}
        </ul>
      </div>
    </div>
  );
}

/** Floating pill header shared by the public pages. */
export function SiteHeader() {
  return (
    <header className="sticky top-3 z-50 px-3 sm:px-6">
      <nav className="mx-auto flex max-w-6xl items-center justify-between rounded-full border border-white/70 bg-white/85 px-4 py-2.5 shadow-lg shadow-indigo-900/5 backdrop-blur-md sm:px-6">
        <Link href="/"><Logo /></Link>
        <div className="hidden gap-7 text-[15px] font-medium text-muted md:flex">
          <Menu label="Products" href="/#products" items={PRODUCTS} cols="grid w-[26rem] grid-cols-2" />
          <Link href="/#ai" className={link}>What the AI does</Link>
          <Link href="/#pricing" className={link}>Pricing</Link>
          <Link href="/#faq" className={link}>FAQ</Link>
          <Link href="/docs" className={link}>Docs</Link>
        </div>
        <div className="flex items-center gap-2 text-[15px]">
          <HeaderAuth appUrl={process.env.DASHBOARD_URL ?? ""} />
          <a href="https://github.com/cryptdecrypt/feedbaq" target="_blank" rel="noopener noreferrer" title="Self-host from GitHub" aria-label="Self-host Feedbaq from GitHub" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-slate-100 hover:text-brand">
            <svg viewBox="0 0 16 16" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" /></svg>
          </a>
        </div>
      </nav>
      <div className="mx-auto mt-2 flex max-w-6xl justify-center gap-4 rounded-full bg-white/80 px-4 py-1.5 text-sm font-medium text-muted backdrop-blur md:hidden">
        <Link href="/#products" className={link}>Products</Link>
          <Link href="/#ai" className={link}>What the AI does</Link>
        <Link href="/#pricing" className={link}>Pricing</Link>
        <Link href="/#faq" className={link}>FAQ</Link>
        <Link href="/docs" className={link}>Docs</Link>
      </div>
    </header>
  );
}
