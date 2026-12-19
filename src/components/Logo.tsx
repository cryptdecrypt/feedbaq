export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#0f1b2a" />
      <path d="M8 9.5A3.5 3.5 0 0 1 11.5 6h9A3.5 3.5 0 0 1 24 9.5v7a3.5 3.5 0 0 1-3.5 3.5H15l-4.5 4v-4A3.5 3.5 0 0 1 8 16.5z" fill="#fff" />
      <path d="M12.5 16.5l7-7m-5 0h5v5" fill="none" stroke="#d93a2f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 text-lg tracking-tight">
      <LogoMark size={size} />
      <span className="font-display"><span className="font-bold">feed</span><span className="font-medium">baq</span></span>
    </span>
  );
}
