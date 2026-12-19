/** Yellow note with a hand-drawn arrow, used to annotate product previews. */
export function Sticker({ children, className = "", arrow = "down-left" }: { children: React.ReactNode; className?: string; arrow?: "down-left" | "down-right" | "none" }) {
  return (
    <span className={`absolute z-10 ${className}`}>
      <span className="sticker">{children}</span>
      {arrow !== "none" && (
        <svg width="46" height="38" viewBox="0 0 46 38" fill="none" aria-hidden="true" className={`absolute -bottom-9 ${arrow === "down-left" ? "left-2" : "right-2 -scale-x-100"}`}>
          <path d="M40 4C30 6 22 12 20 22c-1 5 0 9 3 12m0 0l-8-1m8 1l1-8" stroke="#1d2433" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}
