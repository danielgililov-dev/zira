"use client";

import { Anton, Bangers, Inter, Montserrat, Poppins } from "next/font/google";
import { CAPTION_STYLES, type CaptionStyle, type CaptionStyleKey } from "@/lib/captions";

// The same Google Fonts the captions are rendered with, so each preview looks like the result.
const anton = Anton({ weight: "400", subsets: ["latin"] });
const bangers = Bangers({ weight: "400", subsets: ["latin"] });
const inter = Inter({ weight: "700", subsets: ["latin"] });
const montserrat = Montserrat({ weight: "900", subsets: ["latin"] });
const poppins = Poppins({ weight: "700", subsets: ["latin"] });
const FONT: Record<string, string> = {
  Anton: anton.style.fontFamily,
  Bangers: bangers.style.fontFamily,
  Inter: inter.style.fontFamily,
  Montserrat: montserrat.style.fontFamily,
  Poppins: poppins.style.fontFamily,
};

const SAMPLE = ["found", "a", "treasure", "map"];

function Preview({ k }: { k: keyof typeof CAPTION_STYLES }) {
  const s: CaptionStyle = CAPTION_STYLES[k];
  const words = SAMPLE.slice(0, Math.max(1, Math.min(s.words, 3)));
  const text = (w: string) => (s.preview.upper ? w.toUpperCase() : w);
  return (
    <div className="grid h-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-[linear-gradient(160deg,#3b2f5c,#1d2b3a)] px-2">
      <span
        className="whitespace-nowrap rounded-md px-2 py-0.5 text-center leading-tight"
        style={{
          fontFamily: FONT[s.font],
          fontWeight: s.weight === "black" ? 900 : s.weight === "bold" ? 700 : 400,
          fontSize: Math.round(s.size / (s.words > 2 ? 3.2 : 2.6)),
          color: s.preview.color,
          textShadow: s.preview.shadow,
          background: s.preview.bg,
        }}
      >
        {words.map((w, i) => (
          <span key={i} style={i === 0 ? { color: s.preview.highlight } : undefined}>
            {text(w)}{i < words.length - 1 ? " " : ""}
          </span>
        ))}
      </span>
    </div>
  );
}

export function CaptionPicker({ value, onChange }: { value: CaptionStyleKey; onChange: (k: CaptionStyleKey) => void }) {
  const keys = Object.keys(CAPTION_STYLES) as (keyof typeof CAPTION_STYLES)[];
  const card = (active: boolean) =>
    `flex flex-col justify-start rounded-2xl border p-2.5 text-left transition ${active ? "border-brand bg-brand/10" : "border-line bg-[#1f1f26] hover:border-white/20"}`;
  return (
    <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
      {keys.map((k) => (
        <button key={k} onClick={() => onChange(k)} className={card(value === k)} aria-pressed={value === k}>
          <Preview k={k} />
          <div className="mt-2 px-1 font-semibold">{CAPTION_STYLES[k].label}</div>
          <div className="px-1 text-xs text-muted">{CAPTION_STYLES[k].note}</div>
        </button>
      ))}
      <button onClick={() => onChange("none")} className={card(value === "none")} aria-pressed={value === "none"}>
        <div className="grid h-24 place-items-center rounded-xl bg-[#15151b] text-sm text-muted">No captions</div>
        <div className="mt-2 px-1 font-semibold">None</div>
        <div className="px-1 text-xs text-muted">Just the video and voice</div>
      </button>
    </div>
  );
}
