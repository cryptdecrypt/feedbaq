import Link from "next/link";
import { Logo } from "./Logo";

const link = "hover:text-foreground";
const btn = "inline-flex items-center justify-center rounded-lg px-4 py-2 text-[15px] font-semibold transition bg-brand text-white hover:bg-brand-dark";

/** Public-site header shared by the landing and benchmark pages. */
export function SiteHeader() {
  return (
      <header className="sticky top-0 z-50 border-b border-line bg-background/90 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <Link href="/"><Logo /></Link>
          <div className="hidden gap-7 text-[15px] text-muted md:flex">
            <Link href="/#decisions" className={link}>How it decides</Link>
            <Link href="/#pricing" className={link}>Pricing</Link>
            <Link href="/benchmark" className={link}>Benchmark</Link>
            <Link href="/#faq" className={link}>FAQ</Link>
          </div>
          <div className="flex items-center gap-4 text-[15px]">
            <Link href="/login" className="hidden text-muted hover:text-foreground sm:block">Sign in</Link>
            <Link href="/signup" className={btn}>Start free</Link>
          </div>
        </nav>
        <div className="flex justify-center gap-6 border-t border-line px-6 py-2 text-sm text-muted md:hidden">
        <Link href="/#decisions" className={link}>How it decides</Link>
        <Link href="/#pricing" className={link}>Pricing</Link>
        <Link href="/benchmark" className={link}>Benchmark</Link>
        <Link href="/#faq" className={link}>FAQ</Link>
      </div>
    </header>
  );
}
