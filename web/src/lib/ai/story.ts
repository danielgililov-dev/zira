import "server-only";
import type { Generation } from "../store";
import { silenceUrl } from "../files";
import { FAL_MODELS, check, firstUrl, submit, type Submitted } from "./fal";
import { captionInput, type CAPTION_STYLES } from "../captions";
import { clipSecondsFor, userScript, type ScriptLine } from "../story-script";
import type { StepResult } from "./types";

/**
 * Full video ("story"): one prompt becomes a short animated movie, exactly as long as chosen, like the animated
 * shorts on social media: the story plays out in fast cuts, the characters talk to each other on screen, with
 * reactions and sound effects.
 *
 *   1. plan      a small LLM writes a screenplay: shots of 1.5-4 s, each a moment with an optional spoken line
 *   2. frames    every shot's first frame (Nano Banana 2 edit, the character as reference), all at once
 *   3. voices    every speaking character gets one voice, designed from a description (the user's, from the voice box or
 *                the script, or else one the planner writes to fit the character) with Qwen3-TTS voice design, then
 *                fixed as a speaker embedding so every line sounds like the same person. Each line is read exactly in
 *                that voice. If designing a voice fails, that character gets the closest ElevenLabs preset instead.
 *   4. film      every frame becomes a clip (Veo 3.1 Lite). Silent shots get Veo's own sound effects; spoken shots are
 *                filmed without sound and then lip-synced to their line (Kling LipSync). Veo can't hold one voice
 *                across clips and ad-libs, so its voices aren't used. If the lip-sync fails, the line is laid over the
 *                clip as it is.
 *   5. cut       spoken shots end just after their line; silent shots share the rest, so the shots add up to exactly
 *                the chosen length (free trim)
 *   6. join      clips joined in order (free ffmpeg endpoint)
 *   7. music     a background score (CassetteAI, made while the shots film) turned down to sit under the dialogue,
 *                mixed in and the whole soundtrack brought to social-media loudness (free ffmpeg endpoints). If any
 *                of it fails, the video goes on without music.
 *   8. captions  word-by-word captions burned in (auto-subtitle)
 *
 * Every step is a fal queue job; each browser poll advances whatever is ready, so no request waits on a model.
 */

/** The film look for every frame and clip, matched to the character's art style so they stay consistent. */
const LOOKS: Record<string, { frame: string; motion: string }> = {
  cartoon3d: {
    frame: "Still from a big-budget 3D animated feature film: cinematic composition, dramatic volumetric lighting, rim light, shallow depth of field, rich colour grading, detailed environment",
    motion: "3D animated feature film, fluid, expressive, exaggerated character acting with big facial expressions",
  },
  anime: {
    frame: "Still from a high-budget anime film: cinematic composition, dramatic lighting, painted detailed background, depth of field, vivid colour grading",
    motion: "high-budget anime film, fluid animation, expressive faces and gestures",
  },
  comic: {
    frame: "Frame from a stylised animated film in bold comic style: dynamic cinematic composition, dramatic lighting, vibrant colours",
    motion: "stylised animated film, punchy, expressive character animation",
  },
  realistic: {
    frame: "Cinematic film still shot on a 35mm anamorphic lens: dramatic natural lighting, shallow depth of field, film colour grading",
    motion: "cinematic live-action film, natural, believable acting",
  },
  upload: {
    frame: "Cinematic film still in the same art style as the reference: dramatic lighting, shallow depth of field, rich colour grading",
    motion: "cinematic film in the same style, natural, expressive acting",
  },
};
function look(key: unknown) {
  return LOOKS[String(key)] ?? LOOKS.upload;
}

const CAMERA_MOVES = "static close-up, slow push in, quick push in, handheld follow, tracking shot, low angle, over-the-shoulder, whip pan, slow orbit, crane up, dolly out";

/** Shots average ~3.5 s (plans.ts prices storyScenes() = ceil(seconds / 3.5) shots, each one 4 s clip). */
const SHOT_MIN_SEC = 1.5;
const SILENT_MAX_SEC = 4;
const LINE_WORDS_MAX = 10;
const NARRATOR = /^(the )?narrator$/i;

interface Shot {
  visual: string;
  action: string;
  speaker: string; // "" when silent
  line: string; // "" when silent
  sound: string;
  camera?: string;
  user?: boolean; // a line the user wrote
  clipSec: 4 | 6 | 8;
  img?: Submitted;
  image?: string;
  clip?: Submitted;
  tries?: number;
  video?: string;
  dropped?: boolean; // couldn't be filmed: left out
  voice?: string; // the speaker's ElevenLabs preset, used only if their designed voice fails
  tts?: Submitted; // the line, read in the speaker's voice
  engine?: "designed" | "preset";
  audioSec?: number; // the designed line's file length
  pad?: Submitted; // a designed line followed by silence to the clip's length (Kling needs 2 s or more)
  padMix?: string;
  norm?: Submitted; // ...as a levelled WAV, the audio file Kling accepts
  padded?: string;
  ttsTries?: number;
  audio?: string;
  speech?: number; // seconds until the line's last word ends
  lip?: Submitted; // the clip lip-synced to the line (or, if that failed, the line laid over the clip)
  lipTries?: number;
  laid?: boolean; // the line was laid over the clip without lip-sync
  voiced?: string; // the finished clip with its sound
  len?: number; // seconds of the clip used
  trim?: Submitted;
  final?: string;
}

/** The background-music steps, each a fal job and then its result. */
interface MusicState {
  prompt: string;
  score?: Submitted; // the music
  scoreUrl?: string;
  quiet?: Submitted; // the music turned down
  quietUrl?: string;
  dialog?: Submitted; // the shots' own sound at a steady level
  dialogUrl?: string;
  mix?: Submitted; // video + both sounds
  mixUrl?: string;
  level?: Submitted; // the mixed soundtrack at social-media loudness
  levelUrl?: string;
  remux?: Submitted; // that soundtrack back on the video
  url?: string;
}

/** Loudness targets (LUFS): dialogue and effects, the music well under them, and the finished video. */
const DIALOG_LUFS = -16;
const MUSIC_LUFS = -30;
const FINAL_LUFS = -14;

/** ElevenLabs preset voices (the voice changer accepts these names), by kind. */
const FEMALE_VOICES = ["Sarah", "Laura", "Jessica", "Lily", "Charlotte", "Alice", "Matilda", "Rachel", "Aria"];
const MALE_VOICES = ["Roger", "Charlie", "Liam", "Will", "Eric", "Chris", "Brian", "Daniel", "Callum", "George", "Bill", "Adam"];
const OLDER_MALE = ["George", "Bill"];
const OTHER_VOICES = ["River", "Callum", "Alice"];
/** A line's audio is padded with a pause so it meets Kling LipSync's 2 s minimum; the shot is cut after the words. */
const LINE_PAUSE = '<break time="1.5s" />';
const AFTER_LINE_SEC = 0.45; // a beat after the last word before the cut

/**
 * One fixed voice per speaking character: the main character gets the voice the user chose; everyone else a voice of
 * the kind their description suggests, never one already taken.
 */
export function mainSpeaker(names: string[], speakers: string[], mainName: string): string | undefined {
  const counts = new Map<string, number>();
  for (const sp of speakers) if (sp) counts.set(sp, (counts.get(sp) ?? 0) + 1);
  return (
    names.find((n) => mainName && n.toLowerCase() === mainName.toLowerCase()) ??
    names.find((n) => mainName && n.toLowerCase().includes(mainName.toLowerCase())) ??
    [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  );
}

export function assignVoices(voices: Record<string, string>, speakers: string[], mainName: string, mainVoice: string): Record<string, string> {
  const out: Record<string, string> = {};
  const taken = new Set(mainVoice ? [mainVoice] : []);
  const counts = new Map<string, number>();
  for (const sp of speakers) if (sp) counts.set(sp, (counts.get(sp) ?? 0) + 1);
  const names = [...new Set([...Object.keys(voices), ...counts.keys()])];
  const main =
    names.find((n) => mainName && n.toLowerCase() === mainName.toLowerCase()) ??
    names.find((n) => mainName && n.toLowerCase().includes(mainName.toLowerCase())) ??
    [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (main && mainVoice) out[main] = mainVoice;
  for (const n of names) {
    if (out[n]) continue;
    const d = `${voices[n] ?? ""} ${n}`.toLowerCase();
    const female = /\b(woman|girl|female|lady|mother|mom|mum|grandma|granny|she|her|sister|aunt|queen|princess)\b/.test(d);
    const male = /\b(man|boy|male|guy|father|dad|grandpa|he|his|brother|uncle|king|prince)\b/.test(d);
    const old = /\b(old|elderly|grand\w*|senior|deep|gravelly)\b/.test(d);
    const pool = female ? FEMALE_VOICES : male ? (old ? [...OLDER_MALE, ...MALE_VOICES] : MALE_VOICES) : OTHER_VOICES.concat(MALE_VOICES, FEMALE_VOICES);
    const pick = pool.find((v) => !taken.has(v)) ?? pool[0];
    out[n] = pick;
    taken.add(pick);
  }
  return out;
}

/** One speaking character's designed voice. */
interface Designed {
  desc: string;
  sample: string; // what the voice design reads; the embedding is made from it
  design?: Submitted;
  designUrl?: string;
  clone?: Submitted;
  embedding?: string;
  tries?: number;
  failed?: boolean; // fall back to the ElevenLabs preset
}

interface StoryState {
  kind: "story";
  v: 2;
  stage: "plan" | "film" | "cut" | "join" | "music" | "captions";
  ref: string;
  plan?: Submitted;
  cast?: string;
  voices?: Record<string, string>;
  designed?: Record<string, Designed>;
  shots: Shot[];
  join?: Submitted;
  joined?: string;
  music?: MusicState;
  caption?: Submitted;
  progress: string;
  lastPoll?: number;
}

const RULES = `- "visual": one sentence for the shot's first frame: who is in it and where, their expression and pose, the framing
  (close-up, medium, wide, insert), setting and lighting. A shot with a line is ALWAYS a close-up or medium close-up
  of the speaker: their face big in the frame, facing the camera at a slight angle, nobody else's face in front of
  them (the lip-sync needs to see one clear face). Wide and crowd shots are always silent.
- Make every shot look different from the one before: change the place, the framing or the angle. One continuous,
  natural scene per shot: never floating heads, inset portraits, split screens or collages.
- "action": one sentence: what moves and happens during the shot (gestures, reactions, movement). Big, readable acting.
- "sound": the shot's sound effects and ambience, e.g. "door slams, rain on the window". Never music.
- "camera": one of: ${CAMERA_MOVES}.
- "cast": one or two sentences pinning down every recurring side character, animal and key object exactly (species,
  age, colours, hair, clothing, materials), so they look the same in every shot. Not the main character (they come
  from a reference image). Empty if there are none.
- "voices": for every character who speaks, how they sound: gender, age, pitch, pace, accent and personality, e.g.
  "young woman, bright mid-pitched voice, quick and playful, American accent". If the user describes how someone
  sounds, use their description, word for word. Otherwise invent one that fits the character. Animals and creatures
  get a fitting human voice description (e.g. "squeaky, high-pitched, cheeky little voice").
  Never name or imitate a real person's voice; describe the sound instead.
- "music": one line describing the instrumental background score for the whole video: genre, instruments, tempo and
  mood matching the story (e.g. "playful pizzicato strings and light piano, bouncy, comedic"). No vocals.
Never depict real, identifiable people, minors in any suggestive context, sexual content or graphic violence.`;

const PLANNER = `You write and direct short animated movies for social media, like the viral AI animated shorts: the story
plays out on screen in fast cuts, the characters talk to each other with real reactions and sound effects. No narrator.
MAIN
Turn the user's idea into exactly N shots in story order. Reply with JSON only, no code fences:
{"cast":"...","voices":{"Name":"..."},"music":"...","shots":[{"visual":"...","action":"...","speaker":"Name","line":"...","sound":"...","camera":"..."}]}
- The story: shot 1 hooks instantly (something surprising already happening), then clear stakes, escalating moments and
  a twist or payoff in the last shot. If the idea is vague, invent a specific, fun story. Keep it funny, sweet or
  exciting; dark only if the user asks for it.
- Show it, never tell it: every shot is a moment happening, with characters acting and reacting. Mix close-ups of
  whoever speaks, reaction close-ups, a few wide establishing or action shots and quick inserts of key objects.
- It's a conversation: the main character talks with at least one other character (a friend, a stranger, an animal,
  even an object) who answers back, with jokes, surprises and reactions, like a real scene.
- "line": what the speaker says on screen in this shot: 5 to ${LINE_WORDS_MAX} words, natural and punchy, like a real
  conversation between the characters, each line moving the story on. About three of every four shots have a line; the
  rest are silent reactions or action, with "line" and "speaker" empty. Only someone in the shot speaks. If the user
  quoted words, use them exactly.
- "speaker": the name of who says the line (a key in "voices"), "" when silent.
${RULES}`;

const SCRIPTED = `You direct a short animated movie for social media from the user's script: the story plays out on screen in
fast cuts, the characters talk to each other with real reactions and sound effects. No narrator.
MAIN
The user wrote numbered lines; each is said on screen word for word, in order, by the main character unless the user's
bracket names someone else. Never change, merge, split or drop a user line.
Reply with JSON only, no code fences: {"cast":"...","voices":{"Name":"..."},"music":"...","shots":[...]} where each shot is either
  {"user":1,"speaker":"Name","visual":"...","action":"...","sound":"...","camera":"..."}  a user line, by its number
  {"line":"","visual":"...","action":"...","sound":"...","camera":"..."}                 a silent shot (reaction, action, insert)
  {"line":"...","speaker":"Name","visual":"...","action":"...","sound":"...","camera":"..."} a NEW line (only when told you may add lines)
- Build each user line's shot from the user's bracketed description. Add silent shots between lines where the story
  needs a reaction, an establishing shot or an action beat. Fast pacing; the last shot is a memorable payoff.
- New lines: at most ${LINE_WORDS_MAX} words, in the user's story and voice.
${RULES}`;

function cut(s: unknown, max: number) {
  return String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Who the main character is, for the planner. */
function mainCharacter(params: Record<string, unknown>) {
  const name = cut(params.character, 40);
  const desc = cut(params.characterDesc, 400);
  const voice = cut(params.voiceDesc, 200);
  return (
    `The main character${name ? ` is ${name}` : " is shown in a reference image; give them a name"}` +
    `${desc ? `: ${desc}` : ""}.` +
    (voice ? ` Their voice in "voices", word for word: ${voice}.` : ` Write their voice in "voices" to fit them.`)
  );
}

function jsonOf(text: string): Record<string, unknown> | null {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function voicesOf(raw: Record<string, unknown> | null): Record<string, string> {
  const out: Record<string, string> = {};
  const v = raw?.voices;
  if (v && typeof v === "object") for (const [k, d] of Object.entries(v).slice(0, 8)) out[cut(k, 40)] = cut(d, 120);
  return out;
}

const capWords = (line: string) => line.split(" ").slice(0, LINE_WORDS_MAX + 2).join(" ");

function toShot(x: Record<string, unknown>, line: string, user = false): Shot {
  const spoken = cut(line, 200);
  const speaker = spoken ? cut(x.speaker, 40) : "";
  return {
    visual: cut(x.visual, 400) || "the main character in a fitting setting",
    action: cut(x.action, 300),
    speaker: NARRATOR.test(speaker) ? "" : speaker,
    line: spoken,
    sound: cut(x.sound, 160),
    camera: cut(x.camera, 60) || undefined,
    user,
    clipSec: clipSecondsFor(spoken),
  };
}

function rawShots(raw: Record<string, unknown> | null): Record<string, unknown>[] | null {
  const shots = raw?.shots ?? raw?.scenes;
  return Array.isArray(shots) ? shots.filter((x) => x && typeof x === "object").map((x) => x as Record<string, unknown>) : null;
}

/** An idea turned into shots, keeping at most `n`. Spoken lines are capped to fit a 4 s clip. */
export function parseShots(text: string, n: number): Shot[] | null {
  const shots = rawShots(jsonOf(text))
    ?.map((x) => toShot(x, capWords(cut(x.line, 200))))
    .slice(0, n);
  return shots?.length ? shots : null;
}

/**
 * With a user-written script every user line is said exactly, in order: the model only adds shots around them (silent
 * ones always, new lines only when the script is short). Anything malformed falls back to one shot per user line.
 */
export function applyScript(text: string, script: ScriptLine[], maxShots: number, mayAddLines: boolean): Shot[] {
  const plain = script.map((s) => toShot({ visual: s.hint ?? "" }, s.line, true));
  const planned = rawShots(jsonOf(text));
  if (!planned) return plain;
  const out: Shot[] = [];
  let next = 0;
  let room = maxShots - script.length;
  for (const p of planned) {
    if (Number.isInteger(p.user)) {
      if (Number(p.user) !== next + 1) return plain; // out of order or repeated: don't trust the plan
      out.push(toShot({ ...p, visual: p.visual || script[next].hint }, script[next].line, true));
      next++;
    } else if (room > 0) {
      const line = cut(p.line, 200);
      if (line && !mayAddLines) continue;
      out.push(toShot(p, capWords(line)));
      room--;
    }
  }
  return next === script.length ? out : plain;
}

/**
 * Keeps the plan within the clip seconds it was priced at (one 4 s clip per planned shot) and within the chosen length:
 * spoken shots play their whole clip, so they must fit `seconds` with room for the silent ones. Drops silent shots from
 * the middle first, then (only for an idea, never a user line) spoken ones.
 */
export function fitPlan(shots: Shot[], seconds: number, plannedShots: number): Shot[] {
  const out = [...shots];
  const clipBudget = plannedShots * 4;
  const over = () => {
    const clips = out.reduce((n, s) => n + s.clipSec, 0);
    const spoken = out.filter((s) => s.line).reduce((n, s) => n + s.clipSec - 0.8, 0); // spoken shots may lose 0.8 s
    const silent = out.filter((s) => !s.line).length;
    return clips > clipBudget || spoken + silent * SHOT_MIN_SEC > seconds;
  };
  const dropWhere = (ok: (s: Shot) => boolean) => {
    for (let i = out.length - 2; i >= 1; i--) if (ok(out[i])) return out.splice(i, 1).length > 0;
    return false;
  };
  while (over() && out.length > 1) {
    if (dropWhere((s) => !s.line)) continue;
    if (dropWhere((s) => !s.user)) continue;
    break;
  }
  // Too few shots to fill the video (e.g. a short script planned sparsely): add silent reaction beats after spoken shots.
  const capacity = () => out.reduce((n, s) => n + (s.line ? s.clipSec : SILENT_MAX_SEC), 0);
  for (let k = 0; capacity() < seconds && out.length < plannedShots && k < plannedShots; k++) {
    const spoken = out.map((s, i) => (s.line ? i : -1)).filter((i) => i >= 0);
    const at = spoken.length ? spoken[k % spoken.length] : out.length - 1;
    const base = out[at];
    out.splice(at + 1, 0, {
      visual: `${sentence(base.visual)} A moment later: a close-up reaction.`,
      action: "A silent reaction beat: expressions change, small natural movement, no one speaks.",
      speaker: "",
      line: "",
      sound: base.sound,
      camera: "slow push in",
      clipSec: 4,
    });
  }
  return out;
}

const sentence = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);

/**
 * Once every shot is filmed: how much of each clip to use so the shots add up to exactly `seconds`. Spoken shots end a
 * beat after their last word; silent shots share the rest (1.5-4 s each). If that isn't enough, spoken shots run on
 * (reacting) up to their clip's end; if it's too much, silent shots shrink to 1.5 s, then spoken shots to just after
 * their words.
 */
export function shotLengths(shots: { line: string; clipSec: number; speech?: number }[], seconds: number): number[] {
  const max = shots.map((s) => (s.line ? s.clipSec : Math.min(SILENT_MAX_SEC, s.clipSec)));
  const min = shots.map((s, i) => (s.line ? Math.min(max[i], Math.max(SHOT_MIN_SEC, (s.speech ?? s.clipSec - 0.5) + 0.15)) : Math.min(SHOT_MIN_SEC, max[i])));
  const len = shots.map((s, i) => (s.line ? Math.min(max[i], Math.max(min[i], (s.speech ?? s.clipSec) + AFTER_LINE_SEC)) : min[i]));
  const total = () => len.reduce((a, b) => a + b, 0);
  // Fill: silent shots first, then spoken ones.
  for (const group of [shots.map((s, i) => (s.line ? -1 : i)), shots.map((s, i) => (s.line ? i : -1))]) {
    let open = group.filter((i) => i >= 0 && len[i] < max[i]);
    for (let round = 0; round < 10 && open.length && seconds - total() > 0.005; round++) {
      const each = (seconds - total()) / open.length;
      for (const i of open) len[i] = Math.min(max[i], len[i] + each);
      open = open.filter((i) => len[i] < max[i] - 0.001);
    }
  }
  // Trim: spoken shots back towards just after their words, then everything towards its minimum.
  for (const floor of [len.map((l, i) => (shots[i].line ? Math.max(min[i], Math.min(l, (shots[i].speech ?? l) + AFTER_LINE_SEC)) : l)), min]) {
    let open = len.map((_, i) => i).filter((i) => len[i] > floor[i]);
    for (let round = 0; round < 10 && open.length && total() - seconds > 0.005; round++) {
      const each = (total() - seconds) / open.length;
      for (const i of open) len[i] = Math.max(floor[i], len[i] - each);
      open = open.filter((i) => len[i] > floor[i] + 0.001);
    }
  }
  const out = len.map((l) => Math.round(l * 100) / 100);
  // Put the rounding left over on the shot with the most room for it, so the total is exact.
  const rest = Math.round((seconds - out.reduce((x, y) => x + y, 0)) * 100) / 100;
  if (rest) {
    const room = out.map((l, i) => (rest > 0 ? max[i] - l : l - min[i]));
    const i = room.indexOf(Math.max(...room));
    if (room[i] >= Math.abs(rest)) out[i] = Math.round((out[i] + rest) * 100) / 100;
  }
  return out;
}

function framePrompt(s: Shot, aspect: string, lookKey: unknown, cast?: string) {
  return (
    `${look(lookKey).frame}. Keep the art style of the reference image, and whenever the main character is in the shot, ` +
    `they look exactly like the reference (same face, hairstyle, outfit and proportions). The shot: ${sentence(s.visual)}` +
    (cast ? ` Anyone or anything below that appears looks exactly as described: ${sentence(cast)}` : "") +
    (s.line
      ? ` Framing: medium close-up of ${s.speaker || "the speaker"}, head and shoulders filling most of the frame, face ` +
        `large, sharp and lit, turned towards the camera at a slight angle, mouth closed; nobody else's face in front ` +
        `of them, background softly out of focus.`
      : "") +
    ` One continuous, natural scene: no floating heads, inset portraits, split screen or collage.` +
    ` A moment from a film, caught mid-action, expressive faces. One ${aspect} frame. No captions, subtitles or watermark.` +
    (/"[^"]+"/.test(s.visual)
      ? " The only writing in the image is the quoted words, spelled exactly."
      : " No text, labels, signs or writing anywhere in the image.")
  );
}

export function clipPrompt(s: Shot, lookKey: unknown, voices: Record<string, string> | undefined) {
  const voice = s.speaker ? voices?.[s.speaker] : undefined;
  return (
    `${s.camera ? `Camera: ${s.camera}. ` : ""}${sentence(s.action || s.visual)} ` +
    (s.line
      ? `${s.speaker || "The character in focus"}${voice ? ` (${voice})` : ""} faces the camera or the person they talk to, ` +
        `face clearly visible, and says right away: "${s.line}", then reacts with their mouth closed. `
      : `No one speaks. Sound: ${s.sound || "natural ambient sound of the scene"}. `) +
    `No background music, no narrator. ` +
    `${look(lookKey).motion}, cinematic.`
  );
}

function film(s: Shot, aspect: string, lookKey: unknown, voices: Record<string, string> | undefined) {
  return submit(FAL_MODELS.shotClip, {
    prompt: clipPrompt(s, lookKey, voices),
    image_url: s.image,
    aspect_ratio: aspect,
    duration: `${s.clipSec}s`,
    resolution: "720p",
    // Spoken shots get their sound from the line (lip-synced), so they're filmed silent ($0.03/s instead of $0.05/s).
    generate_audio: !s.line,
    auto_fix: true,
    negative_prompt: "background music, narrator voice-over, subtitles, captions, text, watermark",
  });
}

/** A short script may be filled out with new lines around the user's (~1.5 spoken words a second of video). */
function mayAddLines(script: ScriptLine[], seconds: number) {
  const words = script.reduce((n, l) => n + l.line.split(/\s+/).length, 0);
  return words < seconds * 1.5;
}

function scriptedRequest(prompt: string, script: ScriptLine[], seconds: number, maxShots: number) {
  return (
    `${prompt}\n\nThere are ${script.length} numbered lines. Make at most ${maxShots} shots in total for a ${seconds}-second ` +
    `video, keeping every user line, in order. ` +
    (mayAddLines(script, seconds)
      ? "The script is short: you may add new lines before, between or after the user's to complete the story."
      : "Add no new lines: only silent shots around the user's.")
  );
}

export async function startStory(gen: Generation, ref: string): Promise<StepResult> {
  const n = Number(gen.params.scenes);
  const seconds = Number(gen.params.seconds);
  const script = userScript(gen.prompt);
  const job = await submit(FAL_MODELS.storyPlanner, {
    model: FAL_MODELS.storyPlannerModel,
    system_prompt: (script.length ? SCRIPTED : PLANNER).replace("MAIN", mainCharacter(gen.params)).replace("exactly N shots", `exactly ${n} shots`),
    prompt: script.length ? scriptedRequest(gen.prompt, script, seconds, n) : `Idea for a ${seconds}-second video: ${gen.prompt}`,
    max_tokens: 4000,
    temperature: 0.8,
  });
  const st: StoryState = { kind: "story", v: 2, stage: "plan", ref, plan: job, shots: [], progress: "Writing the screenplay…" };
  return { state: "running", provider_state: st as unknown as Record<string, unknown> };
}

/** Advances one shot as far as its finished jobs allow. Returns an error message if the shot can't be made. */
function readLine(s: Shot, d: Designed | undefined) {
  s.ttsTries = (s.ttsTries ?? 0) + 1;
  if (d?.embedding && s.engine !== "preset") {
    s.engine = "designed";
    return submit(FAL_MODELS.designedVoice, {
      text: s.line,
      speaker_voice_embedding_file_url: d.embedding,
      reference_text: d.sample,
      language: "Auto",
    });
  }
  s.engine = "preset";
  return submit(FAL_MODELS.tts, { text: `${s.line} ${LINE_PAUSE}`, voice: s.voice, stability: 0.4, timestamps: true });
}

const SAMPLE_FILL = "Honestly, I did not see that coming. Give me a second, okay?";

/** What a character's voice design reads: their own lines, so the voice suits them, padded to a useful length. */
function voiceSample(lines: string[]) {
  let t = lines.join(" ").replace(/\s+/g, " ").trim().slice(0, 240);
  if (t.length < 80) t = `${t} ${SAMPLE_FILL}`.trim();
  return t;
}

/** Starts designing a voice for every speaking character. */
async function designVoices(st: StoryState, mainName: string, mainDesc: string, characterDesc: string) {
  const speakers = [...new Set(st.shots.filter((s) => s.line && s.speaker).map((s) => s.speaker))].slice(0, 6);
  const main = mainSpeaker(speakers, st.shots.map((s) => s.speaker), mainName);
  st.designed = {};
  await Promise.all(
    speakers.map(async (name) => {
      const desc =
        (name === main && mainDesc) ||
        st.voices?.[name] ||
        (name === main && characterDesc ? `a natural voice that suits this character: ${characterDesc}` : "natural, warm, expressive voice");
      const d: Designed = { desc, sample: voiceSample(st.shots.filter((s) => s.speaker === name).map((s) => s.line)) };
      st.designed![name] = d;
      try {
        d.tries = 1;
        d.design = await designOne(d);
      } catch (e) {
        console.warn("story voice design not started", name, e);
        d.failed = true;
      }
    }),
  );
}

function designOne(d: Designed) {
  return submit(FAL_MODELS.voiceDesign, {
    prompt: `${d.desc}. Clear, natural, expressive delivery, like a voice actor in an animated film. No background noise.`,
    text: d.sample,
    language: "Auto",
  });
}

/** Moves every designed voice on: designed sample, then the fixed speaker embedding. A voice that fails twice falls back. */
async function advanceVoices(st: StoryState) {
  await Promise.all(
    Object.entries(st.designed ?? {}).map(async ([name, d]) => {
      if (d.failed || d.embedding) return;
      const job = d.clone ?? d.design;
      if (!job) return;
      const c = await check(job);
      if (!("failed" in c) && !c.done) return;
      const result = "result" in c ? c.result : {};
      const url = d.clone ? (result.speaker_embedding as { url?: string } | undefined)?.url : firstUrl(result, "audio");
      if ("failed" in c || !url) {
        console.warn("story voice failed", name, d.clone ? "clone" : "design", "failed" in c ? c.failed : "no output", "try", d.tries);
        d.tries = (d.tries ?? 0) + 1;
        if (d.tries > 2) {
          d.failed = true;
          return;
        }
        if (d.clone) d.clone = await submit(FAL_MODELS.voiceClone, { audio_url: d.designUrl, reference_text: d.sample });
        else d.design = await designOne(d);
        return;
      }
      if (d.clone) d.embedding = url;
      else {
        d.designUrl = url;
        d.clone = await submit(FAL_MODELS.voiceClone, { audio_url: url, reference_text: d.sample });
      }
    }),
  );
}

/**
 * The line laid over the clip without lip-sync (the fallback). compose keeps the clip's full length; merge-audio-video
 * would cut it to the line's.
 */
function laidOver(s: Shot) {
  const clipMs = Math.round(s.clipSec * 1000);
  return submit(FAL_MODELS.compose, {
    tracks: [
      { id: "picture", type: "video", keyframes: [{ url: s.video, timestamp: 0, duration: clipMs }] },
      { id: "line", type: "audio", keyframes: [{ url: s.padded ?? s.audio, timestamp: 0, duration: clipMs }] },
    ],
  });
}

/** The line's audio length from the TTS result: designed voices report the file's duration. */
function audioSeconds(result: Record<string, unknown>): number | null {
  const a = result.audio as { duration?: number } | undefined;
  return typeof a?.duration === "number" && a.duration > 0 ? a.duration : null;
}

/** When the last spoken word ends, from ElevenLabs' character timestamps (the pause after it is not speech). */
export function speechEnd(result: Record<string, unknown>, line: string): number {
  let end = 0;
  const walk = (v: unknown) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== "object") return;
    const o = v as Record<string, unknown>;
    const chars = o.characters, ends = o.character_end_times_seconds;
    if (Array.isArray(chars) && Array.isArray(ends)) {
      chars.forEach((c, i) => {
        if (typeof c === "string" && /[\p{L}\p{N}]/u.test(c) && typeof ends[i] === "number" && ends[i] < 60) end = Math.max(end, ends[i] as number);
      });
    } else Object.values(o).forEach(walk);
  };
  walk(result.timestamps ?? result);
  return end > 0 ? end : Math.max(0.8, line.split(/\s+/).length / 2.8);
}

/** Advances one shot as far as its finished jobs allow. Returns an error message if the shot can't be made. */
async function advanceShot(s: Shot, aspect: string, lookKey: unknown, st: StoryState): Promise<string | null> {
  if (s.dropped || s.voiced) return null;
  const d = s.speaker ? st.designed?.[s.speaker] : undefined;
  // A line is read once its speaker's voice is ready (or has fallen back to a preset).
  if (s.line && !s.tts && !s.audio && (!d || d.failed || d.embedding)) s.tts = await readLine(s, d);
  if (s.tts && !s.audio) {
    const c = await check(s.tts);
    const url = "done" in c && c.done ? firstUrl(c.result, "audio") : null;
    if ("failed" in c || (c.done && !url)) {
      console.warn("story line failed", "failed" in c ? c.failed : "no audio", "voice", s.voice);
      if (s.engine === "designed") {
        if ((s.ttsTries ?? 0) >= 2) s.engine = "preset"; // the designed voice keeps failing: use the preset
      } else if ((s.ttsTries ?? 0) >= 4 || (s.ttsTries ?? 0) >= 2 && !d?.embedding) {
        s.dropped = true; // leave the shot out rather than lose the whole video
        return null;
      } else if (s.voice !== "Aria") s.voice = "Aria"; // an unknown voice name: fall back
      s.tts = await readLine(s, d);
    } else if (url && "result" in c) {
      s.audio = url;
      const len = s.engine === "designed" ? audioSeconds(c.result) : null;
      if (len !== null) s.audioSec = len;
      // Designed voices have no word timings: the file ends just after the words.
      s.speech = Math.round((len !== null ? Math.max(0.5, len - 0.1) : speechEnd(c.result, s.line)) * 100) / 100;
    }
  }
  if (s.img && !s.image) {
    const c = await check(s.img);
    if ("failed" in c) return `frame: ${c.failed}`;
    if (c.done) {
      s.image = firstUrl(c.result, "images") ?? undefined;
      if (!s.image) return "frame: no image";
    }
  }
  if (s.image && !s.clip && !s.video) {
    s.tries = (s.tries ?? 0) + 1;
    s.clip = await film(s, aspect, lookKey, st.voices);
    return null;
  }
  if (s.clip && !s.video) {
    const c = await check(s.clip);
    const url = "done" in c && c.done ? firstUrl(c.result, "video") : null;
    if ("failed" in c || (c.done && !url)) {
      console.warn("story shot failed", "failed" in c ? c.failed : "no video", "try", s.tries);
      if ((s.tries ?? 0) < 2) s.clip = undefined; // film it again once
      else s.dropped = true; // leave it out rather than lose the whole video
      return null;
    }
    if (url) s.video = url;
  }
  if (!s.video) return null;
  if (!s.line) {
    s.voiced = s.video; // silent shots keep Veo's own sound effects
    return null;
  }
  if (!s.audio) return null;
  // Kling LipSync needs a real audio file of at least 2 s. A designed line is padded with silence to the clip's length
  // (compose), then turned into a levelled WAV (loudnorm). If that can't be done, a line that is long enough goes to
  // Kling as it is; a shorter one is laid over the clip without lip-sync.
  if (s.engine === "designed" && !s.padded && !s.laid) {
    const clipMs = Math.round(s.clipSec * 1000);
    const lineMs = Math.min(clipMs, Math.ceil((s.audioSec ?? s.speech ?? 1) * 1000));
    const fail = () => {
      if ((s.audioSec ?? 0) >= 2.05) s.padded = s.audio;
      else s.laid = true;
    };
    if (!s.pad && !s.padMix) {
      const silent = await silenceUrl();
      if (!silent) fail();
      else {
        s.pad = await submit(FAL_MODELS.compose, {
          tracks: [
            { id: "picture", type: "video", keyframes: [{ url: s.video, timestamp: 0, duration: clipMs }] },
            {
              id: "line",
              type: "audio",
              keyframes: [
                { url: s.audio, timestamp: 0, duration: lineMs },
                { url: silent, timestamp: lineMs, duration: Math.max(500, clipMs - lineMs) },
              ],
            },
          ],
        });
        return null;
      }
    } else if (s.pad && !s.padMix) {
      const pc = await check(s.pad);
      if (!("failed" in pc) && !pc.done) return null;
      const url = "result" in pc ? (pc.result.video_url as string | undefined) : undefined;
      if (!url) fail();
      else {
        s.padMix = url;
        s.norm = await submit(FAL_MODELS.loudness, { audio_url: url, integrated_loudness: -16, true_peak: -1.5 });
        return null;
      }
    } else if (s.norm) {
      const nc = await check(s.norm);
      if (!("failed" in nc) && !nc.done) return null;
      const url = "result" in nc ? firstUrl(nc.result, "audio") : null;
      if (url) s.padded = url;
      else fail();
    }
    if (!s.padded && !s.laid) return null;
  }
  if (!s.lip) {
    s.lipTries = (s.lipTries ?? 0) + 1;
    s.lip = s.laid
      ? await laidOver(s)
      : await submit(FAL_MODELS.lipsync, { video_url: s.video, audio_url: s.padded ?? s.audio });
    return null;
  }
  const c = await check(s.lip);
  const url = "done" in c && c.done ? (firstUrl(c.result, "video") ?? (c.result.video_url as string | undefined) ?? null) : null;
  if ("failed" in c || (c.done && !url)) {
    console.warn("story lip-sync failed", "failed" in c ? c.failed : "no video", "try", s.lipTries, "laid", s.laid);
    if (s.laid && (s.lipTries ?? 0) >= 3) {
      s.dropped = true; // leave the shot out rather than lose the whole video
      return null;
    }
    if ((s.lipTries ?? 0) >= 2) s.laid = true; // e.g. no clear face: lay the line over the clip instead
    s.lip = undefined;
  } else if (url) {
    s.voiced = url;
  }
  return null;
}

/** Waits for one music job; throws if it failed, so the video goes on without music. */
async function result(job: Submitted, what: string): Promise<Record<string, unknown> | null> {
  const c = await check(job);
  if ("failed" in c) throw new Error(`${what}: ${c.failed}`);
  return c.done ? c.result : null;
}

/**
 * Advances the music as far as its finished jobs allow; true once the video with music is ready. Tested on fal:
 * compose plays only its audio tracks (not the video's own sound) and mixes them at equal level, so the shots' sound
 * goes in as a track of its own, the music is turned down beforehand, and the mix is brought back up afterwards.
 */
async function advanceMusic(m: MusicState, joined: string, seconds: number): Promise<boolean> {
  const need = (url: string | null, what: string) => {
    if (!url) throw new Error(`${what}: no output`);
    return url;
  };
  if (m.score && !m.scoreUrl) {
    const r = await result(m.score, "score");
    if (r) {
      m.scoreUrl = need(firstUrl(r, "audio_file") ?? firstUrl(r, "audio"), "score");
      m.quiet = await submit(FAL_MODELS.loudness, { audio_url: m.scoreUrl, integrated_loudness: MUSIC_LUFS, true_peak: -2 });
    }
  }
  if (m.quiet && !m.quietUrl) {
    const r = await result(m.quiet, "quiet music");
    if (r) m.quietUrl = need(firstUrl(r, "audio"), "quiet music");
  }
  if (m.dialog && !m.dialogUrl) {
    const r = await result(m.dialog, "dialogue level");
    if (r) m.dialogUrl = need(firstUrl(r, "audio"), "dialogue level");
  }
  if (m.quietUrl && m.dialogUrl && !m.mix) {
    const ms = Math.round(seconds * 1000);
    m.mix = await submit(FAL_MODELS.compose, {
      tracks: [
        { id: "video", type: "video", keyframes: [{ url: joined, timestamp: 0, duration: ms }] },
        { id: "dialog", type: "audio", keyframes: [{ url: m.dialogUrl, timestamp: 0, duration: ms }] },
        { id: "music", type: "audio", keyframes: [{ url: m.quietUrl, timestamp: 0, duration: ms }] },
      ],
    });
  }
  if (m.mix && !m.mixUrl) {
    const r = await result(m.mix, "mix");
    if (r) {
      m.mixUrl = need(typeof r.video_url === "string" ? r.video_url : firstUrl(r, "video"), "mix");
      m.level = await submit(FAL_MODELS.loudness, { audio_url: m.mixUrl, integrated_loudness: FINAL_LUFS, true_peak: -1 });
    }
  }
  if (m.level && !m.levelUrl) {
    const r = await result(m.level, "final level");
    if (r) {
      m.levelUrl = need(firstUrl(r, "audio"), "final level");
      m.remux = await submit(FAL_MODELS.muxAudio, { video_url: m.mixUrl, audio_url: m.levelUrl });
    }
  }
  if (m.remux && !m.url) {
    const r = await result(m.remux, "soundtrack");
    if (r) m.url = need(firstUrl(r, "video"), "soundtrack");
  }
  return Boolean(m.url);
}

export async function pollStory(gen: Generation): Promise<StepResult> {
  const st = gen.provider_state as unknown as StoryState;
  if (st.v !== 2) return { state: "failed", error: "This video was started before an update. Please make it again." };
  if (st.lastPoll && Date.now() - st.lastPoll < 3000) return { state: "running", provider_state: gen.provider_state };
  const raw = gen.params as { seconds: number; scenes: number; aspect: string; look?: string; captions: boolean; captionStyle?: keyof typeof CAPTION_STYLES };
  const p = { ...raw, captionStyle: raw.captionStyle ?? "pop" };
  const running = (): StepResult => ({ state: "running", provider_state: { ...st, lastPoll: Date.now() } as unknown as Record<string, unknown> });

  /** The video so far (with music when that worked), then captions if chosen. */
  async function finish(): Promise<StepResult> {
    const video = st.music?.url ?? st.joined!;
    if (!p.captions) return { state: "done", output: { url: video, kind: "video" } };
    st.caption = await submit(FAL_MODELS.captions, { video_url: video, language: "en", ...captionInput(p.captionStyle, p.aspect) });
    st.stage = "captions";
    st.progress = "Adding captions…";
    return running();
  }

  if (st.stage === "plan") {
    const c = await check(st.plan!);
    if ("failed" in c) return { state: "failed", error: "Writing the screenplay failed." };
    if (!c.done) return running();
    const output = String(c.result.output ?? "");
    const script = userScript(gen.prompt);
    const planned = script.length ? applyScript(output, script, p.scenes, mayAddLines(script, p.seconds)) : parseShots(output, p.scenes);
    if (!planned) return { state: "failed", error: "The screenplay came back unusable." };
    const parsed = jsonOf(output);
    st.cast = cut(parsed?.cast, 500) || undefined;
    st.voices = voicesOf(parsed);
    st.shots = fitPlan(planned, p.seconds, p.scenes);
    const mainName = cut(gen.params.character, 40);
    const mainDesc = cut(gen.params.voiceDesc, 200);
    let mainOf = mainSpeaker(Object.keys(st.voices), st.shots.map((s) => s.speaker), mainName);
    // A line with no speaker is the main character's.
    mainOf ||= mainName || "Main";
    for (const s of st.shots) if (s.line && !s.speaker) s.speaker = mainOf;
    if (mainOf && mainDesc) st.voices[mainOf] = mainDesc;
    // Presets are only the fallback if designing a character's voice fails.
    const fixed = assignVoices(st.voices, st.shots.map((s) => s.speaker), mainName, "");
    for (const s of st.shots) if (s.line) s.voice = fixed[s.speaker] ?? "Aria";
    await designVoices(st, mainName, mainDesc, cut(gen.params.characterDesc, 200));
    // The score is made while the shots film; it only has to be ready by the time they're joined.
    const musicPrompt = cut(parsed?.music, 300) || "light cinematic underscore, warm and playful";
    try {
      st.music = {
        prompt: musicPrompt,
        score: await submit(FAL_MODELS.music, { prompt: `${musicPrompt}, instrumental, no vocals`, duration: Math.min(180, Math.max(10, Math.ceil(p.seconds) + 1)) }),
      };
    } catch (e) {
      console.warn("story music not started", e);
    }
    await Promise.all(
      st.shots.map(async (s) => {
        s.img = await submit(FAL_MODELS.imageWithRef, {
          prompt: framePrompt(s, p.aspect, raw.look, st.cast),
          image_urls: [st.ref],
          aspect_ratio: p.aspect,
          resolution: "1K",
          num_images: 1,
        });
      }),
    );
    st.stage = "film";
    st.progress = `Filming ${st.shots.length} shots…`;
    return running();
  }

  if (st.stage === "film") {
    await advanceVoices(st);
    const errors = await Promise.all(st.shots.map((s) => advanceShot(s, p.aspect, raw.look, st)));
    const err = errors.find(Boolean);
    if (err) {
      console.error("story shot failed", gen.id, err);
      return { state: "failed", error: "One of the shots couldn't be made." };
    }
    st.progress = `Shots ready: ${st.shots.filter((s) => s.voiced).length} of ${st.shots.length}`;
    if (st.shots.some((s) => !s.voiced && !s.dropped)) return running();
    const kept = st.shots.filter((s) => s.voiced);
    if (kept.length < Math.max(1, Math.ceil(st.shots.length * 0.6))) return { state: "failed", error: "Too many shots couldn't be filmed." };
    st.shots = kept;
    const lens = shotLengths(kept.map((s) => ({ line: s.line, clipSec: s.clipSec, speech: s.speech })), p.seconds);
    await Promise.all(
      kept.map(async (s, i) => {
        s.len = lens[i];
        if (s.len >= s.clipSec - 0.05) {
          s.final = s.voiced;
          return;
        }
        // Silent shots start a beat in, past the still first frame; spoken ones from the start so the line is whole.
        const start = s.line ? 0 : Math.round(Math.min(0.5, s.clipSec - s.len) * 100) / 100;
        s.trim = await submit(FAL_MODELS.trimVideo, { video_url: s.voiced, start_time: start, duration: s.len });
      }),
    );
    st.stage = "cut";
    st.progress = "Editing…";
    return running();
  }

  if (st.stage === "cut") {
    for (const s of st.shots) {
      if (s.final || !s.trim) continue;
      const c = await check(s.trim);
      const url = "done" in c && c.done ? firstUrl(c.result, "video") : null;
      if ("failed" in c || (c.done && !url)) {
        console.warn("story trim failed; using the whole clip", "failed" in c ? c.failed : "no video");
        s.final = s.voiced;
      } else if (url) s.final = url;
    }
    if (st.shots.some((s) => !s.final)) return running();
    const urls = st.shots.map((s) => s.final!);
    if (urls.length === 1) st.joined = urls[0];
    else st.join = await submit(FAL_MODELS.joinVideos, { video_urls: urls });
    st.stage = "join";
    st.progress = "Putting the shots together…";
    return running();
  }

  if (st.stage === "join") {
    if (!st.joined) {
      const c = await check(st.join!);
      if ("failed" in c) return { state: "failed", error: "Joining the shots failed." };
      if (!c.done) return running();
      st.joined = firstUrl(c.result, "video") ?? undefined;
      if (!st.joined) return { state: "failed", error: "Joining the shots returned no video." };
    }
    if (st.music) {
      try {
        st.music.dialog = await submit(FAL_MODELS.loudness, { audio_url: st.joined, integrated_loudness: DIALOG_LUFS, true_peak: -1 });
        st.stage = "music";
        st.progress = "Adding music…";
        return running();
      } catch (e) {
        console.warn("story music skipped", e);
        st.music = undefined;
      }
    }
    return finish();
  }

  if (st.stage === "music") {
    try {
      const done = await advanceMusic(st.music!, st.joined!, p.seconds);
      if (!done) return running();
    } catch (e) {
      // Music is a finishing touch: carry on without it rather than lose the video.
      console.warn("story music failed; going on without it", gen.id, e instanceof Error ? e.message : e);
      st.music = undefined;
    }
    return finish();
  }

  // captions
  const c = await check(st.caption!);
  if ("failed" in c || (c.done && !firstUrl(c.result, "video"))) {
    // Captions are the last touch: deliver the finished video without them rather than lose it.
    console.error("story captions failed", gen.id, "failed" in c ? c.failed : "no video");
    return { state: "done", output: { url: st.music?.url ?? st.joined!, kind: "video" } };
  }
  if (!c.done) return running();
  return { state: "done", output: { url: firstUrl(c.result, "video")!, kind: "video" } };
}
