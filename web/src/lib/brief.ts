/** The Prompt Assistant's options. Shared by the browser (the form) and the server (validation). */

export const BRIEF_KINDS = ["video", "image", "ideas"] as const;
export const BRIEF_LENGTHS = [5, 10, 15, 20, 30] as const;
export const BRIEF_SHAPES = ["9:16", "1:1", "16:9"] as const;
export const BRIEF_MOODS = { funny: "Funny", cinematic: "Cinematic", emotional: "Emotional", epic: "Epic" } as const;
export const BRIEF_SCENES = [1, 2, 3] as const;
export interface Brief {
  kind: (typeof BRIEF_KINDS)[number];
  seconds: (typeof BRIEF_LENGTHS)[number];
  shape: (typeof BRIEF_SHAPES)[number];
  mood: keyof typeof BRIEF_MOODS;
  scenes: (typeof BRIEF_SCENES)[number];
}

function oneOf<T>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}
/** Never trusts the browser: anything unknown falls back to the default. */
export function readBrief(v: unknown): Brief | null {
  if (!v || typeof v !== "object") return null;
  const b = v as Record<string, unknown>;
  return {
    kind: oneOf(b.kind, BRIEF_KINDS, "video"),
    seconds: oneOf(Number(b.seconds) as Brief["seconds"], BRIEF_LENGTHS, 10),
    shape: oneOf(b.shape, BRIEF_SHAPES, "9:16"),
    mood: oneOf(b.mood, Object.keys(BRIEF_MOODS) as Brief["mood"][], "funny"),
    scenes: oneOf(Number(b.scenes) as Brief["scenes"], BRIEF_SCENES, 3),
  };
}

