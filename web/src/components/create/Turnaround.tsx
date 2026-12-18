/** Simple turnaround-sheet illustration used for the base character choices (no AI image needed). */
function Fig({ x, y, s, turn = 0, hair }: { x: number; y: number; s: number; turn?: number; hair: "short" | "long" }) {
  const w = 1 - Math.abs(turn) * 0.42;
  return (
    <g transform={`translate(${x} ${y}) scale(${s * w} ${s})`}>
      <circle cx="0" cy="-150" r="30" fill="#e8c4a6" />
      {hair === "long" ? (
        <path d="M-34 -160 Q0 -205 34 -160 L38 -95 Q0 -88 -38 -95Z" fill="#d9b26a" />
      ) : (
        <path d="M-32 -158 Q0 -200 32 -158 Q20 -172 0 -170 Q-20 -172 -32 -158Z" fill="#2b2118" />
      )}
      <path d="M-50 -110 Q0 -126 50 -110 L58 0 Q0 10 -58 0Z" fill="#141418" />
      <rect x="-42" y="-4" width="36" height="150" rx="14" fill="#55565e" />
      <rect x="6" y="-4" width="36" height="150" rx="14" fill="#55565e" />
      <rect x="-48" y="140" width="44" height="16" rx="8" fill="#f2f2f2" />
      <rect x="4" y="140" width="44" height="16" rx="8" fill="#f2f2f2" />
      <rect x="-80" y="-104" width="24" height="100" rx="12" fill="#e8c4a6" />
      <rect x="56" y="-104" width="24" height="100" rx="12" fill="#e8c4a6" />
    </g>
  );
}

export function Turnaround({ kind }: { kind: "boy" | "girl" | "any" }) {
  if (kind === "any") {
    return (
      <svg viewBox="0 0 300 400" className="h-full w-full">
        <rect width="300" height="400" fill="#1f1f26" />
        <circle cx="150" cy="190" r="70" fill="none" stroke="url(#ta)" strokeWidth="6" strokeDasharray="10 12" />
        <path d="M150 155v70M115 190h70" stroke="url(#ta)" strokeWidth="8" strokeLinecap="round" />
        <defs>
          <linearGradient id="ta" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8183f4" /><stop offset="1" stopColor="#f2609e" />
          </linearGradient>
        </defs>
      </svg>
    );
  }
  const hair = kind === "girl" ? "long" : "short";
  return (
    <svg viewBox="0 0 300 400" className="h-full w-full">
      <rect width="300" height="400" fill="#ece8f1" />
      <Fig x={95} y={235} s={1} hair={hair} />
      <Fig x={205} y={130} s={0.5} turn={0.6} hair={hair} />
      <Fig x={262} y={130} s={0.5} turn={1} hair={hair} />
      <Fig x={205} y={300} s={0.5} turn={-0.6} hair={hair} />
      <Fig x={262} y={300} s={0.5} hair={hair} />
    </svg>
  );
}
