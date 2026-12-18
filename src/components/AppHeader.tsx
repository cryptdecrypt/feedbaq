import Link from "next/link";
import { Logo } from "./Logo";

export function AppHeader({ active }: { active: "inbox" | "topics" }) {
  const tab = (on: boolean) => `rounded-full px-3 py-1 text-sm ${on ? "bg-brand-soft font-medium text-brand" : "text-muted hover:text-foreground"}`;
  return (
    <header className="flex items-center justify-between border-b border-line pb-4">
      <Link href="/"><Logo /></Link>
      <nav className="flex gap-1">
        <Link href="/inbox" className={tab(active === "inbox")}>Inbox</Link>
        <Link href="/topics" className={tab(active === "topics")}>Topik</Link>
      </nav>
    </header>
  );
}
