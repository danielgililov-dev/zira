"use client";

import { CAPTION_STYLES, CAPTION_STYLE_KEYS, type CaptionPreview, type CaptionStyle } from "@/lib/captionStyles";
import { Label, Pills } from "./studio";

const SAMPLE = ["That", "outfit?", "No", "way!", "Wait…", "idea!"];

/** A tiny picture of what the captions will look like. */
function Sample({ p }: { p: CaptionPreview }) {
  const words = SAMPLE.slice(0, Math.min(p.words, 3));
  const hotAt = p.words === 1 ? 0 : 1;
  const outline = p.stroke === "transparent" ? undefined : `2.5px ${p.stroke}`;
  return (
    <span
      className={`inline-block max-w-full truncate px-1.5 leading-tight ${p.box ? "rounded bg-black/70 px-2 py-0.5" : ""}`}
      style={{
        fontFamily: p.font, fontWeight: p.weight, textTransform: p.upper ? "uppercase" : "none", color: p.color,
        fontSize: p.words === 1 ? 22 : 15, WebkitTextStroke: outline, paintOrder: "stroke fill",
        textShadow: p.glow ? `0 0 8px ${p.glow}, 0 0 16px ${p.glow}` : p.box ? undefined : "0 2px 3px rgba(0,0,0,.5)",
        transform: p.words === 1 ? "rotate(-3deg)" : undefined,
      }}
    >
      {words.map((w, i) => (
        <span key={i} style={i === hotAt && p.hot !== p.color ? { color: p.hot } : undefined}>{i ? " " : ""}{w}</span>
      ))}
    </span>
  );
}

/** Captions on or off, and their look. Captions are free: they're drawn onto the finished video. */
export function CaptionPicker({ value, onChange, last, onLast }: {
  value: CaptionStyle | null;
  onChange: (v: CaptionStyle | null) => void;
  /** The style to turn back on with. */
  last: CaptionStyle;
  onLast: (v: CaptionStyle) => void;
}) {
  return (
    <div>
      <Label aside="Free">Captions</Label>
      <Pills
        options={[{ value: "off", label: "Off" }, { value: "on", label: "On" }]}
        value={value ? "on" : "off"}
        onChange={(v) => onChange(v === "on" ? last : null)}
      />
      {value && (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CAPTION_STYLE_KEYS.map((k) => {
              const s = CAPTION_STYLES[k];
              const on = value === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => { onChange(k); onLast(k); }}
                  aria-pressed={on}
                  className={`flex flex-col justify-start overflow-hidden rounded-2xl border text-left transition ${on ? "border-fuchsia-400 ring-2 ring-fuchsia-400/40" : "border-line hover:border-white/30"}`}
                >
                  <div className="flex h-16 w-full shrink-0 items-center justify-center bg-gradient-to-br from-[#3b1d5e] via-[#5b2a4a] to-[#7a3b1f]">
                    <Sample p={s.preview} />
                  </div>
                  <div className="px-2.5 py-2">
                    <div className="font-display text-sm font-bold">{s.label}</div>
                    <div className="text-xs leading-snug text-muted">{s.note}</div>
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted">Captions follow what the characters say, word by word. Videos with no talking come out without them.</p>
        </>
      )}
    </div>
  );
}
