import type { Metadata } from "next";

export const metadata: Metadata = { title: "Upload a file", robots: { index: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
