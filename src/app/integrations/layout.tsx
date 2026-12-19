import type { Metadata } from "next";

export const metadata: Metadata = { title: "Alerts and API", robots: { index: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
