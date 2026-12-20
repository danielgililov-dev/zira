import "server-only";
import type { Generation } from "../store";
import { FAL_MODELS, check, firstUrl, submit, type Submitted } from "./fal";
import { captionInput, type CAPTION_STYLES } from "../captions";
import { clipSecondsFor, userScript, type ScriptLine } from "../story-script";
import { VOICES } from "./prompts";
import type { StepResult } from "./types";

/**
 * Full video ("story"): one prompt becomes a short animated movie, exactly as long as chosen, like the animated
 * shorts on social media: the story plays out in fast cuts, the characters talk to each other on screen, with
 * reactions and sound effects.
 *
 *   1. plan      a small LLM writes a screenplay: shots of 1.5-4 s, each a moment with an optional spoken line
 *   2. frames    every shot's first frame (Nano Banana 2 edit, the character as reference), all at once
 *   3. film      every frame becomes a clip with its own sound (Veo 3.1 Lite: dialogue with lip-sync, sound effects)
 *   3b. voice    Veo picks a new voice for every clip, so each spoken shot's voice is separated from its sound effects
 *                (Demucs) and changed to that character's one fixed ElevenLabs voice (speech-to-speech keeps the timing,
 *                so the lips still match), then mixed back with the effects and levelled. If that fails, the shot keeps
 *                Veo's voice.
 *   4. cut       spoken shots keep their whole clip; the silent ones are trimmed so the shots add up to exactly the
 *                chosen length (free trim)
 *   5. join      clips joined in order (free ffmpeg endpoint)
 *   6. music     a background score (CassetteAI, made while the shots film) turned down to sit under the dialogue,
 *                mixed in and the whole soundtrack brought to social-media loudness (free ffmpeg endpoints). If any
 *                of it fails, the video goes on without music.
 *   7. captions  word-by-word captions burned in (auto-subtitle)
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
  voice?: string; // the speaker's fixed ElevenLabs voice
  polish?: Polish; // the voice change in progress
  voiced?: string; // the clip with the fixed voice (or Veo's, if changing it failed)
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

interface Polish {
  step: "stems" | "voice" | "mix" | "level" | "mux";
  job: Submitted;
  stems?: string[]; // effects and ambience, without the voice
  vocals?: string;
  voice?: string;
  mix?: string;
  level?: string;
}

/** ElevenLabs preset voices (the voice changer accepts these names), by kind. */
const FEMALE_VOICES = ["Sarah", "Laura", "Jessica", "Lily", "Charlotte", "Alice", "Matilda", "Rachel", "Aria"];
const MALE_VOICES = ["Roger", "Charlie", "Liam", "Will", "Eric", "Chris", "Brian", "Daniel", "Callum", "George", "Bill", "Adam"];
const OLDER_MALE = ["George", "Bill"];
const OTHER_VOICES = ["River", "Callum", "Alice"];
const SHOT_LUFS = -18;

/**
 * One fixed voice per speaking character: the main character gets the voice the user chose; everyone else a voice of
 * the kind their description suggests, never one already taken.
 */
export function assignVoices(voices: Record<string, string>, speakers: string[], mainName: string, mainVoice: string): Record<string, string> {
  const out: Record<string, string> = {};
  const taken = new Set([mainVoice]);
  const counts = new Map<string, number>();
  for (const sp of speakers) if (sp) counts.set(sp, (counts.get(sp) ?? 0) + 1);
  const names = [...new Set([...Object.keys(voices), ...counts.keys()])];
  const main =
    names.find((n) => mainName && n.toLowerCase() === mainName.toLowerCase()) ??
    names.find((n) => mainName && n.toLowerCase().includes(mainName.toLowerCase())) ??
    [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (main) out[main] = mainVoice;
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

interface StoryState {
  kind: "story";
  v: 2;
  stage: "plan" | "film" | "cut" | "join" | "music" | "captions";
  ref: string;
  plan?: Submitted;
  cast?: string;
  voices?: Record<string, string>;
  shots: Shot[];
  join?: Submitted;
  joined?: string;
  music?: MusicState;
  caption?: Submitted;
  progress: string;
  lastPoll?: number;
}

const RULES = `- "visual": one sentence for the shot's first frame: who is in it and where, their expression and pose, the framing
  (close-up, medium, wide, insert), setting and lighting. When someone speaks, their face is clearly visible.
- "action": one sentence: what moves and happens during the shot (gestures, reactions, movement). Big, readable acting.
- "sound": the shot's sound effects and ambience, e.g. "door slams, rain on the window". Never music.
- "camera": one of: ${CAMERA_MOVES}.
- "cast": one or two sentences pinning down every recurring side character, animal and key object exactly (species,
  age, colours, hair, clothing, materials), so they look the same in every shot. Not the main character (they come
  from a reference image). Empty if there are none.
- "voices": a short voice description (age, gender, tone, accent) for every character who speaks.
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
  whoever speaks, reaction close-ups, wide establishing shots, quick inserts of key objects and action shots.
- "line": what the speaker says on screen in this shot: at most ${LINE_WORDS_MAX} words, natural and punchy, like a real
  conversation between the characters. About two of every three shots have a line; the rest are silent reactions or
  action, with "line" and "speaker" empty. Only someone in the shot speaks. If the user quoted words, use them exactly.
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
  const voice = VOICES[params.voice as keyof typeof VOICES] ?? VOICES.Aria;
  return (
    `The main character${name ? ` is ${name}` : " is shown in a reference image; give them a name"}` +
    `${desc ? `: ${desc}` : ""}. Their voice in "voices": ${voice.toLowerCase()} voice.`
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
 * Once every shot is filmed: how much of each clip to use so the shots add up to exactly `seconds`. Spoken shots keep
 * their whole clip (the line runs through it); silent shots share the rest, 1.5-4 s each. If the silent ones can't
 * absorb it all, spoken shots give up a little of their clip's tail (at most 0.8 s, usually the pause after the line).
 */
export function shotLengths(shots: { line: string; clipSec: number }[], seconds: number): number[] {
  const len = shots.map((s) => s.clipSec as number);
  const silent = shots.map((s, i) => (s.line ? -1 : i)).filter((i) => i >= 0);
  const spoken = len.reduce((n, l, i) => n + (shots[i].line ? l : 0), 0);
  let rest = seconds - spoken;
  let open = [...silent];
  for (let round = 0; round < 8 && open.length; round++) {
    const each = rest / open.length;
    const clamped = open.filter((i) => each < SHOT_MIN_SEC || each > Math.min(SILENT_MAX_SEC, shots[i].clipSec));
    if (!clamped.length) {
      for (const i of open) len[i] = each;
      break;
    }
    for (const i of clamped) {
      len[i] = each < SHOT_MIN_SEC ? SHOT_MIN_SEC : Math.min(SILENT_MAX_SEC, shots[i].clipSec);
      rest -= len[i];
    }
    open = open.filter((i) => !clamped.includes(i));
  }
  const excess = len.reduce((a, b) => a + b, 0) - seconds;
  const talk = shots.map((s, i) => (s.line ? i : -1)).filter((i) => i >= 0);
  if (excess > 0.02 && talk.length) for (const i of talk) len[i] -= Math.min(0.8, excess / talk.length);
  return len.map((l) => Math.round(l * 100) / 100);
}

function framePrompt(s: Shot, aspect: string, lookKey: unknown, cast?: string) {
  return (
    `${look(lookKey).frame}. Keep the art style of the reference image, and whenever the main character is in the shot, ` +
    `they look exactly like the reference (same face, hairstyle, outfit and proportions). The shot: ${sentence(s.visual)}` +
    (cast ? ` Anyone or anything below that appears looks exactly as described: ${cast}` : "") +
    (s.line ? ` ${s.speaker || "The speaker"}'s face is clearly visible, mouth closed.` : "") +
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
    (s.line ? `${s.speaker || "The character in focus"}${voice ? ` (${voice})` : ""} says, lips in sync: "${s.line}" ` : "No one speaks. ") +
    `Sound: ${s.sound || "natural ambient sound of the scene"}. No background music, no narrator. ` +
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
    generate_audio: true,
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
async function advanceShot(s: Shot, aspect: string, lookKey: unknown, st: StoryState): Promise<string | null> {
  if (s.dropped || s.voiced) return null;
  if (s.video) {
    await advancePolish(s);
    return null;
  }
  if (s.img && !s.image) {
    const c = await check(s.img);
    if ("failed" in c) return `frame: ${c.failed}`;
    if (!c.done) return null;
    s.image = firstUrl(c.result, "images") ?? undefined;
    if (!s.image) return "frame: no image";
  }
  if (s.image && !s.clip) {
    s.tries = (s.tries ?? 0) + 1;
    s.clip = await film(s, aspect, lookKey, st.voices);
    return null;
  }
  if (s.clip) {
    const c = await check(s.clip);
    const url = "done" in c && c.done ? firstUrl(c.result, "video") : null;
    if ("failed" in c || (c.done && !url)) {
      console.warn("story shot failed", "failed" in c ? c.failed : "no video", "try", s.tries);
      if ((s.tries ?? 0) < 2) s.clip = undefined; // film it again once
      else s.dropped = true; // leave it out rather than lose the whole video
    } else if (url) {
      s.video = url;
      await advancePolish(s);
    }
  }
  return null;
}

/**
 * Gives a spoken shot its character's fixed voice: separate the voice from the effects, change it, mix it back, level
 * it. Silent shots keep their sound as filmed. Any failure keeps Veo's own voice for that shot.
 */
async function advancePolish(s: Shot): Promise<void> {
  const video = s.video!;
  if (!s.line || !s.voice) {
    s.voiced = video;
    return;
  }
  try {
    const p = s.polish;
    if (!p) {
      s.polish = { step: "stems", job: await submit(FAL_MODELS.stems, { audio_url: video, model: "htdemucs", stems: ["vocals", "drums", "bass", "other"], output_format: "wav" }) };
      return;
    }
    const c = await check(p.job);
    if ("failed" in c) throw new Error(`${p.step}: ${c.failed}`);
    if (!c.done) return;
    const r = c.result;
    const ms = s.clipSec * 1000;
    const url = (v: unknown) => (v && typeof v === "object" && typeof (v as { url?: unknown }).url === "string" ? (v as { url: string }).url : null);
    if (p.step === "stems") {
      p.vocals = url(r.vocals) ?? undefined;
      p.stems = ["drums", "bass", "other"].map((k) => url(r[k])).filter((u): u is string => Boolean(u));
      if (!p.vocals) throw new Error("stems: no vocals");
      p.step = "voice";
      p.job = await submit(FAL_MODELS.voiceChanger, { audio_url: p.vocals, voice: s.voice, model_id: "eleven_multilingual_sts_v2", output_format: "mp3_44100_128" });
    } else if (p.step === "voice") {
      p.voice = firstUrl(r, "audio") ?? undefined;
      if (!p.voice) throw new Error("voice: no audio");
      // compose plays only its audio tracks, mixed at equal level, so the voice and the effects go in as tracks.
      const tracks = [p.voice, ...(p.stems ?? [])].map((u, i) => ({ id: `a${i}`, type: "audio", keyframes: [{ url: u, timestamp: 0, duration: ms }] }));
      p.step = "mix";
      p.job = await submit(FAL_MODELS.compose, { tracks: [{ id: "video", type: "video", keyframes: [{ url: video, timestamp: 0, duration: ms }] }, ...tracks] });
    } else if (p.step === "mix") {
      p.mix = typeof r.video_url === "string" ? r.video_url : (firstUrl(r, "video") ?? undefined);
      if (!p.mix) throw new Error("mix: no video");
      p.step = "level";
      p.job = await submit(FAL_MODELS.loudness, { audio_url: p.mix, integrated_loudness: SHOT_LUFS, true_peak: -1 });
    } else if (p.step === "level") {
      p.level = firstUrl(r, "audio") ?? undefined;
      if (!p.level) throw new Error("level: no audio");
      p.step = "mux";
      p.job = await submit(FAL_MODELS.muxAudio, { video_url: video, audio_url: p.level });
    } else {
      const out = firstUrl(r, "video");
      if (!out) throw new Error("mux: no video");
      s.voiced = out;
      s.polish = undefined;
    }
  } catch (e) {
    console.warn("story voice change failed; keeping Veo's voice", e instanceof Error ? e.message : e);
    s.voiced = video;
    s.polish = undefined;
  }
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
    const mainVoice = String(gen.params.voice ?? "") in VOICES ? String(gen.params.voice) : "Aria";
    const fixed = assignVoices(st.voices, st.shots.map((s) => s.speaker), cut(gen.params.character, 40), mainVoice);
    for (const s of st.shots) if (s.line) s.voice = fixed[s.speaker] ?? mainVoice;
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
    const lens = shotLengths(kept, p.seconds);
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
