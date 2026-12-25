/** Caption looks for videos. Shared by the video tool (names and previews) and the server (validation). */
export interface CaptionPreview {
  font: string; weight: number; upper: boolean; color: string; hot: string; stroke: string; box?: boolean; glow?: string;
  /** How many words show at once (1 = one word at a time). */
  words: number;
}
export const CAPTION_STYLES = {
  pop: { label: "Pop", note: "Bold, yellow highlight", preview: { font: "ZiraCapPoppins", weight: 900, upper: true, color: "#fff", hot: "#FFD400", stroke: "#000", words: 3 } },
  classic: { label: "Classic", note: "Clean subtitles", preview: { font: "ZiraCapPoppins", weight: 800, upper: false, color: "#fff", hot: "#fff", stroke: "#000", words: 6 } },
  neon: { label: "Neon", note: "Glow, cyan highlight", preview: { font: "ZiraCapPoppins", weight: 900, upper: false, color: "#fff", hot: "#22e6ff", stroke: "#7c3aed", glow: "#a855f7", words: 3 } },
  box: { label: "Boxed", note: "White on a dark box", preview: { font: "ZiraCapPoppins", weight: 800, upper: false, color: "#fff", hot: "#fff", stroke: "transparent", box: true, words: 5 } },
  comic: { label: "Comic", note: "One word at a time", preview: { font: "ZiraCapBangers", weight: 400, upper: true, color: "#FFD400", hot: "#FFD400", stroke: "#000", words: 1 } },
} as const satisfies Record<string, { label: string; note: string; preview: CaptionPreview }>;
export type CaptionStyle = keyof typeof CAPTION_STYLES;
export const CAPTION_STYLE_KEYS = Object.keys(CAPTION_STYLES) as CaptionStyle[];
export const DEFAULT_CAPTION_STYLE: CaptionStyle = "pop";
export function isCaptionStyle(v: unknown): v is CaptionStyle {
  return typeof v === "string" && v in CAPTION_STYLES;
}
