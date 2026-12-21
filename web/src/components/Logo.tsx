import Link from "next/link";

/** The ribbon path of Zira's mark (a Z folded like a ribbon), in a 48×48 box. */
export const RIBBON_Z =
  "M9.5 15.6 C18.8 13.3 28.4 11.5 35 11.1 C38.7 10.9 39.8 13.7 37.4 15.8 L15.2 34.4 C13 36.2 13.9 38.5 16.9 38.2 C24.4 37.4 31.2 35.9 38.6 33.5";

/** Zira's mark: a flat ribbon Z in the brand gradient (gradient "zira-ribbon" is defined once in the root layout). */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="4 6 40 37" className={className} aria-hidden>
      <path d={RIBBON_Z} fill="none" stroke="url(#zira-ribbon)" strokeWidth="8" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-display text-2xl font-extrabold tracking-tight" aria-label="Zira home">
      <LogoMark />
      {!compact && (
        <span>
          Zir<span className="text-gradient">a</span>
        </span>
      )}
    </Link>
  );
}
