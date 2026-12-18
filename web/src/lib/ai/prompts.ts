/** Turns what the user typed into the prompt each model gets. Shared by every provider. */

export const CHARACTER_STYLES = {
  cartoon3d: { label: "3D cartoon", prompt: "stylised 3D animated film character, soft global illumination, expressive big eyes, clean render" },
  anime: { label: "Anime", prompt: "anime character design, clean cel shading, crisp line art" },
  realistic: { label: "Realistic", prompt: "photorealistic character, natural skin texture, studio photography" },
  comic: { label: "Comic", prompt: "bold comic book character design, ink outlines, flat vibrant colours" },
} as const;
export type CharacterStyle = keyof typeof CHARACTER_STYLES;

export const CHARACTER_BASES = {
  boy: { label: "Boy", prompt: "a young man" },
  girl: { label: "Girl", prompt: "a young woman" },
  any: { label: "Custom", prompt: "" },
} as const;
export type CharacterBase = keyof typeof CHARACTER_BASES;

export const ASPECTS = ["9:16", "1:1", "16:9"] as const;
export type Aspect = (typeof ASPECTS)[number];

/** ElevenLabs voice names as the TTS endpoint expects them (verify on the model page before going live). */
export const VOICES = {
  Aria: "Warm, natural female",
  Roger: "Confident male",
  Sarah: "Soft, friendly female",
  Charlie: "Casual, upbeat male",
  Laura: "Bright, energetic female",
  George: "Deep, calm male",
} as const;
export type Voice = keyof typeof VOICES;

export function characterSheetPrompt(desc: string, base: CharacterBase, style: CharacterStyle) {
  const who = [CHARACTER_BASES[base].prompt, desc].filter(Boolean).join(", ");
  return (
    `Character turnaround reference sheet of ${who}. ${CHARACTER_STYLES[style].prompt}. ` +
    "One large full-body front view on the left, and smaller front three-quarter, side profile, back and rear " +
    "three-quarter views on the right. Neutral standing pose, plain light grey studio background, identical face, " +
    "hairstyle, outfit, colours and proportions in every view. No text, no logos, no watermark."
  );
}

export function imagePrompt(prompt: string, withCharacter: boolean) {
  return withCharacter
    ? `Using the character from the reference sheet: ${prompt}. Keep their face, hairstyle, outfit and proportions exactly the same. Single scene, no text.`
    : prompt;
}

export function videoPrompt(prompt: string) {
  return `${prompt}. Smooth natural motion, consistent character, cinematic camera.`;
}
