import Link from "next/link";

/** Zira's mark: a rounded spark-tile with a bold Z cut through by a light streak (motion / video). */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="zira-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8183f4" />
          <stop offset=".5" stopColor="#f2609e" />
          <stop offset="1" stopColor="#fdb43c" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="36" height="36" rx="11" fill="url(#zira-g)" />
      <path d="M12.5 12.5h15L13 27.5h14.5" fill="none" stroke="#0c0c10" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M29.5 6.5l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="#fff" />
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
