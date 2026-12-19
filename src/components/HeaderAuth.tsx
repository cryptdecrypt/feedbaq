"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/** Sign-in buttons for the public site. Shows "Open dashboard" when a session already exists, so visiting the home page never looks like a logout. */
export function HeaderAuth({ appUrl }: { appUrl: string }) {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/auth/me").then((r) => { if (live && r.ok) setSignedIn(true); }).catch(() => {});
    return () => { live = false; };
  }, []);
  if (signedIn)
    return <a href={`${appUrl}/inbox`} className="inline-flex rounded-full bg-brand px-5 py-2 font-semibold text-white transition hover:bg-brand-dark">Open dashboard</a>;
  return (
    <>
      <Link href={`${appUrl}/login`} className="hidden px-3 font-medium text-muted hover:text-foreground sm:block">Sign in</Link>
      <Link href={`${appUrl}/signup`} className="inline-flex rounded-full bg-brand px-5 py-2 font-semibold text-white transition hover:bg-brand-dark">Start free</Link>
    </>
  );
}
