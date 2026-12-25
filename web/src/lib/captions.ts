import "server-only";
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { CaptionStyle } from "./captionStyles";

/**
 * Burned-in captions for finished videos: the speech is transcribed with word timings (OpenRouter speech-to-text),
 * turned into an ASS subtitle file in the chosen style, and drawn onto the video with ffmpeg (bundled: ffmpeg-static,
 * fonts in web/public/fonts, all open-licence). Costs well under a cent per video.
 */
const run = promisify(execFile);
const STT_MODEL = process.env.ZIRA_STT_MODEL || "elevenlabs/scribe-v2";
const ORIGIN = process.env.OPENROUTER_ORIGIN || "https://openrouter.ai";
export const FONTS_DIR = path.join(process.cwd(), "public", "fonts");

export interface Word { word: string; start: number; end: number }

async function ffmpegPath(): Promise<string> {
  const mod = (await import("ffmpeg-static")) as unknown as { default?: string } | string;
  const p = typeof mod === "string" ? mod : mod.default;
  if (!p) throw new Error("ffmpeg is not available");
  return p;
}

/** Speech → words with start and end times (seconds). Empty when nobody speaks. */
export async function transcribe(audioMp3: Buffer, names: string[]): Promise<Word[]> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");
  const r = await fetch(`${ORIGIN}/api/v1/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: STT_MODEL,
      input_audio: { data: audioMp3.toString("base64"), format: "mp3" },
      response_format: "verbose_json",
      timestamp_granularities: ["word"],
      ...(names.length ? { keyterms: names.slice(0, 20) } : {}),
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!r.ok) throw new Error(`transcription ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = (await r.json()) as { words?: { word?: string; text?: string; start?: number; end?: number; type?: string }[] };
  return (j.words ?? [])
    .filter((w) => w.type !== "spacing" && w.type !== "audio_event")
    .map((w) => ({ word: String(w.word ?? w.text ?? "").trim(), start: Number(w.start), end: Number(w.end) }))
    .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end >= w.start);
}

// ---------------------------------------------------------------- Subtitle file

interface Look {
  font: string; scale: number; upper: boolean; words: number;
  color: string; hot: string | null; outline: string; outlineW: number; shadow: number; box: boolean;
  /** Distance from the bottom, as a share of the height. */
  raise: number; grow: number; pop: boolean; glow: boolean;
}
// ASS colours are &HAABBGGRR.
const LOOKS: Record<CaptionStyle, Look> = {
  pop: { font: "Poppins Black", scale: 0.095, upper: true, words: 3, color: "&H00FFFFFF", hot: "&H0000D4FF", outline: "&H00000000", outlineW: 0.085, shadow: 0, box: false, raise: 0.27, grow: 112, pop: false, glow: false },
  classic: { font: "Poppins ExtraBold", scale: 0.066, upper: false, words: 6, color: "&H00FFFFFF", hot: null, outline: "&H00000000", outlineW: 0.07, shadow: 2, box: false, raise: 0.12, grow: 100, pop: false, glow: false },
  neon: { font: "Poppins Black", scale: 0.09, upper: false, words: 3, color: "&H00FFFFFF", hot: "&H00FFE622", outline: "&H00ED3A7C", outlineW: 0.08, shadow: 0, box: false, raise: 0.27, grow: 110, pop: false, glow: true },
  box: { font: "Poppins ExtraBold", scale: 0.062, upper: false, words: 5, color: "&H00FFFFFF", hot: null, outline: "&H50000000", outlineW: 0.28, shadow: 0, box: true, raise: 0.12, grow: 100, pop: false, glow: false },
  comic: { font: "Bangers", scale: 0.15, upper: true, words: 1, color: "&H0000D4FF", hot: null, outline: "&H00000000", outlineW: 0.09, shadow: 3, box: false, raise: 0.3, grow: 100, pop: true, glow: false },
};

const t = (s: number) => {
  const cs = Math.max(0, Math.round(s * 100));
  const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), sec = Math.floor((cs % 6000) / 100), c = cs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
};
const clean = (w: string) => w.replace(/[{}\\]/g, "").replace(/\s+/g, " ");

/** Short groups of words that are said together. */
export function chunks(words: Word[], max: number): Word[][] {
  const out: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (cur.length && (cur.length >= max || w.start - prev.end > 0.6 || /[.!?]$/.test(prev.word))) {
      out.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length) out.push(cur);
  return out;
}

export function buildAss(words: Word[], style: CaptionStyle, width: number, height: number): string {
  const L = LOOKS[style];
  const base = Math.min(width, height);
  const size = Math.round(base * L.scale);
  const outlineW = Math.max(1, Math.round(size * L.outlineW));
  const marginV = Math.round(height * L.raise);
  const head = [
    "[Script Info]", "ScriptType: v4.00+", `PlayResX: ${width}`, `PlayResY: ${height}`, "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Cap,${L.font},${size},${L.color},${L.color},${L.outline},&H80000000,0,0,0,0,100,100,0,0,${L.box ? 3 : 1},${outlineW},${L.shadow},2,${Math.round(width * 0.08)},${Math.round(width * 0.08)},${marginV},1`,
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const lines: string[] = [];
  const groups = chunks(words, L.words);
  groups.forEach((g, gi) => {
    const next = groups[gi + 1];
    // Keep a group up a little after its last word, but never over the next one.
    const groupEnd = Math.min(g[g.length - 1].end + 0.35, next ? next[0].start : Infinity);
    const text = (w: Word) => clean(L.upper ? w.word.toUpperCase() : w.word);
    const glow = L.glow ? "{\\blur3}" : "";
    if (L.pop) {
      g.forEach((w, i) => {
        const end = g[i + 1] ? g[i + 1].start : groupEnd;
        lines.push(`Dialogue: 0,${t(w.start)},${t(Math.max(end, w.start + 0.15))},Cap,,0,0,0,,{\\fscx60\\fscy60\\t(0,90,\\fscx118\\fscy118)\\t(90,170,\\fscx100\\fscy100)}${text(w)}`);
      });
      return;
    }
    if (!L.hot) {
      lines.push(`Dialogue: 0,${t(g[0].start)},${t(groupEnd)},Cap,,0,0,0,,${glow}${g.map(text).join(" ")}`);
      return;
    }
    // One line per spoken word: the whole group, with that word coloured and a little bigger.
    g.forEach((w, i) => {
      const start = i === 0 ? g[0].start : w.start;
      const end = g[i + 1] ? g[i + 1].start : groupEnd;
      const body = g.map((x, j) => (j === i ? `{\\c${L.hot}\\fscx${L.grow}\\fscy${L.grow}}${text(x)}{\\r}${glow}` : text(x))).join(" ");
      lines.push(`Dialogue: 0,${t(start)},${t(Math.max(end, start + 0.1))},Cap,,0,0,0,,${glow}${body}`);
    });
  });
  return [...head, ...lines, ""].join("\n");
}

// ---------------------------------------------------------------- Video

/** The video's width and height, read from ffmpeg's description of the file. */
async function size(ff: string, file: string): Promise<{ width: number; height: number }> {
  const r = await run(ff, ["-hide_banner", "-i", file], { maxBuffer: 1 << 20 }).catch((e: { stderr?: string }) => ({ stderr: e.stderr ?? "" }));
  const m = /Video:.*?(\d{3,5})x(\d{3,5})/.exec(String(r.stderr));
  if (!m) throw new Error("couldn't read the video size");
  return { width: Number(m[1]), height: Number(m[2]) };
}

/**
 * The finished video with captions drawn on it, or null when nobody speaks in it.
 * `words` can be given (tests); otherwise the speech is transcribed (a paid call, well under a cent).
 */
export async function captionVideo(video: Buffer, style: CaptionStyle, names: string[], words?: Word[]): Promise<Buffer | null> {
  const ff = await ffmpegPath();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "zira-cc-"));
  try {
    const input = path.join(dir, "in.mp4");
    await fs.writeFile(input, video);
    if (!words) {
      const audio = path.join(dir, "speech.mp3");
      await run(ff, ["-y", "-i", input, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", audio], { maxBuffer: 1 << 20 });
      words = await transcribe(await fs.readFile(audio), names);
    }
    if (!words.length) return null;
    const { width, height } = await size(ff, input);
    await fs.writeFile(path.join(dir, "subs.ass"), buildAss(words, style, width, height));
    const output = path.join(dir, "out.mp4");
    await run(ff, [
      "-y", "-i", input, "-vf", `ass=subs.ass:fontsdir=${FONTS_DIR}`,
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", output,
    ], { cwd: dir, maxBuffer: 1 << 22, timeout: 200_000 });
    return await fs.readFile(output);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
