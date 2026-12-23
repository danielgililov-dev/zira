/** Turns what the user typed into the prompt each model gets. Shared by every provider. Zira makes 3D cartoons only. */

/** The one look everything is made in. */
export const CARTOON_STYLE =
  "high-end 3D animated feature film style: stylised cartoon characters with big expressive eyes and appealing " +
  "proportions, soft global illumination, rich colours, cinematic lighting, clean detailed render";

/** Who the character starts as. "any" is fully described by the user. */
export const CHARACTER_BASES = {
  boy: { label: "Boy", prompt: "a young boy, about 10 years old" },
  girl: { label: "Girl", prompt: "a young girl, about 10 years old" },
  teen: { label: "Teen", prompt: "a teenager" },
  woman: { label: "Woman", prompt: "a young adult woman" },
  man: { label: "Man", prompt: "a young adult man" },
  grandma: { label: "Grandma", prompt: "a warm, friendly grandmother" },
  grandpa: { label: "Grandpa", prompt: "a cheerful grandfather" },
  any: { label: "Custom", prompt: "" },
} as const;
export type CharacterBase = keyof typeof CHARACTER_BASES;

/** Optional age for any character (described or from a photo). "Auto" leaves it to the base or the photo. */
export const AGES = {
  auto: { label: "Auto", prompt: "" },
  kid: { label: "Kid (6–10)", prompt: "Make them a child, about 6 to 10 years old." },
  teen: { label: "Teen (13–17)", prompt: "Make them a teenager, about 13 to 17 years old." },
  youngAdult: { label: "Young adult", prompt: "Make them a young adult, in their twenties." },
  adult: { label: "Adult", prompt: "Make them an adult, in their thirties to fifties." },
  senior: { label: "Senior", prompt: "Make them a senior, in their sixties or older." },
} as const;
export type Age = keyof typeof AGES;

export const ASPECTS = ["9:16", "1:1", "16:9"] as const;
export type Aspect = (typeof ASPECTS)[number];

/** ElevenLabs voice names (only used by the retired talking tool's old jobs). */
export const VOICES = {
  Aria: "Warm, natural female",
  Roger: "Confident male",
  Sarah: "Soft, friendly female",
  Charlie: "Casual, upbeat male",
  Laura: "Bright, energetic female",
  George: "Deep, calm male",
} as const;
export type Voice = keyof typeof VOICES;

const SHEET_LAYOUT =
  "Character turnaround sheet, 16:9: five views side by side on a plain light grey studio background: front, front " +
  "three-quarter, side profile, back, and a large head-and-shoulders close-up of the face on the right. Neutral " +
  "standing pose, identical face, hairstyle, outfit, colours and proportions in every view. No text, no labels, no " +
  "logos, no watermark.";

export function characterSheetPrompt(desc: string, base: CharacterBase, age: Age = "auto") {
  const who = [CHARACTER_BASES[base]?.prompt, desc].filter(Boolean).join(", ");
  const ageNote = AGES[age]?.prompt ? ` ${AGES[age].prompt} (This age overrides any other age above.)` : "";
  return `${SHEET_LAYOUT} The character: ${who}.${ageNote} Original character, ${CARTOON_STYLE}.`;
}

/** A cartoon version of the person in the photo, as a turnaround sheet. */
export function photoCharacterPrompt(changes: string, age: Age) {
  return (
    `Turn the person in the photo into an original 3D cartoon character who clearly resembles them: keep their face ` +
    `shape, skin tone, eye colour, hairstyle, hair colour, facial hair, glasses and overall look, as if they were a ` +
    `character in an animated film. ${AGES[age]?.prompt ?? ""} ` +
    (changes ? `Changes: ${changes}. ` : "Keep their outfit from the photo, simplified. ") +
    `${CARTOON_STYLE}. ${SHEET_LAYOUT}`
  );
}

export function imagePrompt(prompt: string, withCharacter: boolean) {
  return withCharacter
    ? `Using the characters and images from the references: ${prompt}. Keep each character's face, hairstyle, outfit and proportions exactly the same. Single scene, no text. ${CARTOON_STYLE}.`
    : `${prompt}. Single scene, no text. ${CARTOON_STYLE}.`;
}

export interface VideoRef {
  name: string | null; // a character's name, or null for a plain image
  kind: "character" | "image";
}

/**
 * The video prompt. References are numbered @Image1, @Image2… in the order they're sent; "@Name" in what the user
 * typed is pointed at that character's image.
 */
export function videoPrompt(prompt: string, refs: VideoRef[]) {
  let text = prompt;
  const lines = refs.map((r, i) => {
    const tag = `@Image${i + 1}`;
    if (r.name) {
      const esc = r.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      text = text.replace(new RegExp(`@${esc}(?![\\w(])`, "gi"), `${r.name} (${tag})`);
    }
    return r.kind === "character"
      ? `${tag} is the character sheet of ${r.name ?? "a character"}: keep their face, hair, outfit and proportions exactly.`
      : `${tag}${r.name ? ` (${r.name})` : ""} is a reference image (a place, prop or object to use as shown).`;
  });
  return (
    `${text}\n\n` +
    (lines.length ? `References: ${lines.join(" ")}\n` : "") +
    `Style: ${CARTOON_STYLE}. A short animated scene with natural camera cuts that mix wide shots with expressive ` +
    `close-up reaction shots, warm cinematic lighting, shallow depth of field, lively acting and sound: dialogue ` +
    `with lip-sync, sound effects and ambience. No text, captions or watermark.`
  );
}
