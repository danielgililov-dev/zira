import Link from "next/link";

/** Zira's mark: the 3D gradient ribbon Z (same art as the home page wordmark, on a transparent background). */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- tiny static brand art
  return <img src="/brand/z-mark.webp" alt="" aria-hidden className={`${className} select-none object-contain`} draggable={false} />;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2 font-fun text-[1.45rem] font-bold min-[400px]:gap-2.5 min-[400px]:text-[1.7rem]" aria-label="Zira home">
      <LogoMark className="h-8 w-8 min-[400px]:h-9 min-[400px]:w-9" />
      {!compact && (
        <span>
          Zir<span className="text-gradient">a</span>
        </span>
      )}
    </Link>
  );
}
