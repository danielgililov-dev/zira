/** A simple drawn cartoon bust for card art (no AI image needed). */
export interface FaceLook {
  skin: string;
  hair: string;
  shirt: string;
  style: "curly" | "bun" | "short" | "long" | "spiky";
  bg: [string, string];
}

export const FACES: FaceLook[] = [
  { skin: "#8a5a3c", hair: "#1d1410", shirt: "#f2609e", style: "curly", bg: ["#3b2a6e", "#c25a8c"] },
  { skin: "#f1c7a6", hair: "#e9b04f", shirt: "#8183f4", style: "long", bg: ["#2a3d7a", "#7d62d9"] },
  { skin: "#d9a27d", hair: "#2a1a12", shirt: "#fdb43c", style: "spiky", bg: ["#5b2a52", "#f2609e"] },
  { skin: "#f4d3bd", hair: "#d8d8de", shirt: "#7cc7a4", style: "bun", bg: ["#283c55", "#5f8fc2"] },
  { skin: "#c58c65", hair: "#3b2416", shirt: "#5aa0f2", style: "short", bg: ["#3a2350", "#8183f4"] },
];

function Hair({ look, back }: { look: FaceLook; back?: boolean }) {
  const c = look.hair;
  switch (look.style) {
    case "curly":
      return back ? (
        <g fill={c}>
          {[-62, -40, -16, 10, 36, 60, -70, 68].map((x, i) => (
            <circle key={i} cx={100 + x} cy={i > 5 ? 112 : 62 + Math.abs(x) * 0.35} r={i > 5 ? 22 : 26} />
          ))}
        </g>
      ) : null;
    case "long":
      return back ? <path d="M38 96 Q36 30 100 26 Q164 30 162 96 L170 190 Q100 205 30 190Z" fill={c} /> : (
        <path d="M46 88 Q58 40 100 38 Q150 40 156 92 Q128 64 92 62 Q66 66 46 88Z" fill={c} />
      );
    case "bun":
      return back ? <circle cx="100" cy="24" r="24" fill={c} /> : (
        <path d="M44 92 Q48 36 100 34 Q152 36 156 92 Q140 58 100 56 Q60 58 44 92Z" fill={c} />
      );
    case "spiky":
      return back ? null : <path d="M42 90 L50 46 L66 60 L76 28 L92 50 L104 20 L116 48 L132 26 L138 58 L156 44 L158 90 Q100 60 42 90Z" fill={c} />;
    default:
      return back ? null : <path d="M44 90 Q46 34 100 32 Q154 34 156 90 Q150 62 120 56 Q90 66 60 60 Q48 70 44 90Z" fill={c} />;
  }
}

export function CartoonFace({ look, className = "" }: { look: FaceLook; className?: string }) {
  const id = `bg-${look.bg[0].slice(1)}-${look.style}`;
  return (
    <svg viewBox="0 0 200 260" className={className} preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={look.bg[0]} />
          <stop offset="1" stopColor={look.bg[1]} />
        </linearGradient>
      </defs>
      <rect width="200" height="260" fill={`url(#${id})`} />
      <circle cx="160" cy="40" r="50" fill="#fff" opacity=".07" />
      <Hair look={look} back />
      {/* body */}
      <path d="M28 262 Q30 196 100 190 Q170 196 172 262Z" fill={look.shirt} />
      <rect x="86" y="160" width="28" height="36" rx="12" fill={look.skin} />
      {/* head */}
      <ellipse cx="100" cy="108" rx="58" ry="62" fill={look.skin} />
      <ellipse cx="44" cy="112" rx="9" ry="13" fill={look.skin} />
      <ellipse cx="156" cy="112" rx="9" ry="13" fill={look.skin} />
      <Hair look={look} />
      {/* eyes */}
      {[76, 124].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="112" rx="14" ry="17" fill="#fff" />
          <circle cx={x + 2} cy="115" r="9.5" fill="#2b1d14" />
          <circle cx={x + 5} cy="110" r="3.6" fill="#fff" />
        </g>
      ))}
      <path d="M64 88 Q76 82 88 87M112 87 Q124 82 136 88" stroke="#2b1d14" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".75" />
      <ellipse cx="62" cy="136" rx="10" ry="6" fill="#f2609e" opacity=".3" />
      <ellipse cx="138" cy="136" rx="10" ry="6" fill="#f2609e" opacity=".3" />
      <path d="M84 142 Q100 158 116 142" stroke="#5a2a1a" strokeWidth="4.5" strokeLinecap="round" fill="#fff" />
    </svg>
  );
}
