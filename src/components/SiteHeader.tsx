import Link from "next/link";
import { Logo } from "./Logo";

const link = "hover:text-foreground";

/** Floating pill header shared by the landing and benchmark pages. */
export function SiteHeader() {
  return (
    <header className="sticky top-3 z-50 px-3 sm:px-6">
      <nav className="mx-auto flex max-w-6xl items-center justify-between rounded-full border border-white/70 bg-white/85 px-4 py-2.5 shadow-lg shadow-indigo-900/5 backdrop-blur-md sm:px-6">
        <Link href="/"><Logo /></Link>
        <div className="hidden gap-7 text-[15px] font-medium text-muted md:flex">
          <Link href="/#decisions" className={link}>How it decides</Link>
          <Link href="/#pricing" className={link}>Pricing</Link>
          <Link href="/benchmark" className={link}>Benchmark</Link>
          <Link href="/#faq" className={link}>FAQ</Link>
        </div>
        <div className="flex items-center gap-2 text-[15px]">
          <Link href="/login" className="hidden px-3 font-medium text-muted hover:text-foreground sm:block">Sign in</Link>
          <Link href="/signup" className="inline-flex rounded-full bg-brand px-5 py-2 font-semibold text-white transition hover:bg-brand-dark">Start free</Link>
        </div>
      </nav>
      <div className="mx-auto mt-2 flex max-w-6xl justify-center gap-5 rounded-full bg-white/80 px-4 py-1.5 text-sm font-medium text-muted backdrop-blur md:hidden">
        <Link href="/#decisions" className={link}>How it decides</Link>
        <Link href="/#pricing" className={link}>Pricing</Link>
        <Link href="/benchmark" className={link}>Benchmark</Link>
        <Link href="/#faq" className={link}>FAQ</Link>
      </div>
    </header>
  );
}
