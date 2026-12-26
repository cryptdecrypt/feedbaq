/* eslint-disable @next/next/no-img-element -- small static screenshots, no optimiser needed */
/** Real screens of the app, framed as a tablet or a phone. */
export function Tablet({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`rounded-[1.4rem] bg-[var(--ink)] p-2 shadow-2xl shadow-black/30 sm:p-3 ${className}`}>
      <img src={src} alt={alt} width={1180} height={820} className="block h-auto w-full rounded-xl" />
    </div>
  );
}
export function Phone({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`rounded-[2rem] bg-[var(--ink)] p-2 shadow-2xl shadow-black/30 ${className}`}>
      <img src={src} alt={alt} width={390} height={780} className="block h-auto w-full rounded-[1.5rem]" />
    </div>
  );
}
