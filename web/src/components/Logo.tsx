import Link from "next/link";

/** Zira's mark: the 3D gradient ribbon Z (same art as the home page wordmark, on a transparent background). */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- tiny static brand art
  return <img src="/brand/z-mark.webp" alt="" aria-hidden className={`${className} select-none object-contain`} draggable={false} />;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-fun text-[1.7rem] font-bold" aria-label="Zira home">
      <LogoMark />
      {!compact && (
        <span>
          Zir<span className="text-gradient">a</span>
        </span>
      )}
    </Link>
  );
}
