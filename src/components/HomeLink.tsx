"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};
/** On app.<domain>, "/" goes to the inbox, so the homepage is the bare domain. Self-hosted installs keep one origin. */
const home = () => (window.location.hostname.startsWith("app.") ? `${window.location.protocol}//${window.location.hostname.slice(4)}/` : "/");

export function HomeLink() {
  const href = useSyncExternalStore(noop, home, () => "/");
  return <a href={href} className="self-start text-sm text-muted hover:text-brand">← Back to homepage</a>;
}
