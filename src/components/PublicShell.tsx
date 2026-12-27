"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/client";

export type Info = { googleUrl: string | null; name: string; currency: string; bookingOpen: boolean; openTime: string; closeTime: string; services: { id: number; name: string; price: number; duration: number }[] };

/** Customer-facing page: the business's name, never the app's navigation. */
export function PublicShell({ slug, title, children }: { slug: string; title: (id: boolean) => string; children: (info: Info) => ReactNode }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => { let live = true; api<Info>(`/api/public/${slug}`).then((r) => { if (!live) return; if (r.ok) setInfo(r.data); else setMissing(true); }); return () => { live = false; }; }, [slug]);
  return (
    <main className="mesh flex min-h-screen w-full flex-1 flex-col items-center justify-center gap-4 p-4">
      <div className="w-full max-w-md rounded-3xl border border-white bg-white p-6 shadow-xl shadow-indigo-900/10">
        {missing ? <p className="text-sm text-muted">Halaman tidak tersedia. · This page is not available.</p> : !info ? <p className="text-sm text-muted">Loading…</p> : (
          <><h1 className="text-2xl font-bold">{info.name}</h1><p className="mb-4 text-sm text-muted">{title(info.currency === "IDR")}</p>{children(info)}</>
        )}
      </div>
      <p className="text-xs text-muted">Powered by <a className="underline" href="/legal/privacy">Feedbaq · privacy</a></p>
    </main>
  );
}
