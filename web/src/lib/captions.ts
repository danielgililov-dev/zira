/**
 * Caption styles for Full Video. Each maps to fal auto-subtitle settings (named colours only; any Google Font).
 * Sizes are for a 720 px-wide vertical video and scaled up for wide ones. `preview` styles the picker in the browser.
 */
export type CaptionColor =
  | "white" | "black" | "red" | "green" | "blue" | "yellow" | "orange" | "purple" | "pink" | "brown" | "gray" | "cyan" | "magenta";

export interface CaptionStyle {
  label: string;
  note: string;
  font: string;
  weight: "normal" | "bold" | "black";
  size: number;
  words: number;
  color: CaptionColor;
  highlight: CaptionColor;
  stroke: CaptionColor;
  strokeWidth: number;
  background: CaptionColor | "none";
  backgroundOpacity: number;
  position: "top" | "center" | "bottom";
  offset: number; // -200…200 px, positive moves down
  animate: boolean;
  preview: { font: string; color: string; highlight: string; shadow: string; bg?: string; upper?: boolean };
}

export const CAPTION_STYLES = {
  pop: {
    label: "Pop",
    note: "Bold, word by word, yellow highlight",
    font: "Montserrat", weight: "black", size: 56, words: 2,
    color: "white", highlight: "yellow", stroke: "black", strokeWidth: 4, background: "none", backgroundOpacity: 0,
    position: "center", offset: 180, animate: true,
    preview: { font: "'Montserrat', system-ui, sans-serif", color: "#fff", highlight: "#facc15", shadow: "0 0 3px #000, 0 2px 0 #000", upper: false },
  },
  clean: {
    label: "Clean",
    note: "Simple white subtitles, full phrases",
    font: "Inter", weight: "bold", size: 40, words: 5,
    color: "white", highlight: "white", stroke: "black", strokeWidth: 2, background: "none", backgroundOpacity: 0,
    position: "bottom", offset: -120, animate: false,
    preview: { font: "'Inter', system-ui, sans-serif", color: "#fff", highlight: "#fff", shadow: "0 1px 3px #000" },
  },
  boxed: {
    label: "Boxed",
    note: "White text on a dark box",
    font: "Poppins", weight: "bold", size: 44, words: 3,
    color: "white", highlight: "cyan", stroke: "black", strokeWidth: 0, background: "black", backgroundOpacity: 0.65,
    position: "bottom", offset: -160, animate: true,
    preview: { font: "'Poppins', system-ui, sans-serif", color: "#fff", highlight: "#22d3ee", shadow: "none", bg: "rgba(0,0,0,.65)" },
  },
  bold: {
    label: "Headline",
    note: "Big uppercase, one word at a time",
    font: "Anton", weight: "normal", size: 76, words: 1,
    color: "white", highlight: "white", stroke: "black", strokeWidth: 5, background: "none", backgroundOpacity: 0,
    position: "center", offset: 160, animate: true,
    preview: { font: "'Anton', Impact, sans-serif", color: "#fff", highlight: "#fff", shadow: "0 0 4px #000, 0 3px 0 #000", upper: true },
  },
  comic: {
    label: "Comic",
    note: "Playful, pink highlight",
    font: "Bangers", weight: "normal", size: 60, words: 3,
    color: "white", highlight: "pink", stroke: "black", strokeWidth: 4, background: "none", backgroundOpacity: 0,
    position: "center", offset: 180, animate: true,
    preview: { font: "'Bangers', 'Comic Sans MS', cursive", color: "#fff", highlight: "#f472b6", shadow: "0 0 3px #000, 0 2px 0 #000" },
  },
} satisfies Record<string, CaptionStyle>;

export type CaptionStyleKey = keyof typeof CAPTION_STYLES | "none";
export const CAPTION_KEYS = [...(Object.keys(CAPTION_STYLES) as (keyof typeof CAPTION_STYLES)[]), "none"] as const;

/** The auto-subtitle input for a style. Full videos are 720p, where the base sizes render small, so text is scaled up. */
export function captionInput(key: keyof typeof CAPTION_STYLES, aspect: string) {
  const s: CaptionStyle = CAPTION_STYLES[key];
  const scale = aspect === "16:9" ? 1.6 : 1.5;
  return {
    font_name: s.font,
    font_weight: s.weight,
    font_size: Math.round(s.size * scale),
    words_per_subtitle: s.words,
    font_color: s.color,
    highlight_color: s.highlight,
    stroke_color: s.stroke,
    stroke_width: s.strokeWidth,
    background_color: s.background,
    background_opacity: s.backgroundOpacity,
    position: aspect === "16:9" && s.position === "center" ? "bottom" : s.position,
    y_offset: aspect === "16:9" && s.position === "center" ? -60 : s.offset,
    enable_animation: s.animate,
  };
}
