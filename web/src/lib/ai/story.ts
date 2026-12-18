import "server-only";
import type { Generation } from "../store";
import { FAL_MODELS, check, firstUrl, submit, type Submitted } from "./fal";
import { captionInput, type CAPTION_STYLES } from "../captions";
import { userScript, type ScriptLine } from "../story-script";
import type { StepResult } from "./types";

/**
 * Full video ("story"): one prompt becomes an animated short, exactly as long as chosen: the story is SHOWN in moving
 * scenes while a narrator tells it, like the animated story videos on social media.
 *
 *   1. plan      a small LLM writes the story as scenes: what happens on screen + the narration over it
 *   2. voice     every scene's narration (ElevenLabs) and start frame (Nano Banana 2 edit, character as reference) at once.
 *                When all narration is in, it is re-read faster or slower if needed to fit the chosen length, then each
 *                shot gets a short silent beat before its line so the scenes add up to exactly that length.
 *   3. shots     - story scenes: a 6 or 10 s clip (Hailuo 2.3 Fast), cut to beat + line, narration laid over it
 *                - only when the user asks for it: the character talking to camera (Kling AI Avatar, lips from the voice)
 *   4. join      clips joined in order (free ffmpeg endpoint)
 *   5. captions  word-by-word captions burned in (auto-subtitle)
 *
 * Every step is a fal queue job; each browser poll advances whatever is ready, so no request waits on a model.
 */

/** The film look for every frame and clip, matched to the character's art style so they stay consistent. */
const LOOKS: Record<string, { frame: string; motion: string }> = {
  cartoon3d: {
    frame: "Still from a big-budget 3D animated feature film: cinematic composition, dramatic volumetric lighting, rim light, shallow depth of field, rich colour grading, detailed environment",
    motion: "3D animated feature film style, fluid expressive character animation, cinematic camera work",
  },
  anime: {
    frame: "Still from a high-budget anime film: cinematic composition, dramatic lighting, painted detailed background, depth of field, vivid colour grading",
    motion: "anime film style, fluid animation, dynamic cinematic camera work",
  },
  comic: {
    frame: "Frame from a stylised animated film in bold comic style: dynamic cinematic composition, dramatic lighting, vibrant colours",
    motion: "stylised animated film, punchy expressive animation, dynamic camera work",
  },
  realistic: {
    frame: "Cinematic film still shot on a 35mm anamorphic lens: dramatic natural lighting, shallow depth of field, film colour grading",
    motion: "cinematic live-action film, natural motion, smooth professional camera work",
  },
  upload: {
    frame: "Cinematic film still in the same art style as the reference: dramatic lighting, shallow depth of field, rich colour grading",
    motion: "cinematic film, natural fluid motion, smooth professional camera work",
  },
};
function look(key: unknown) {
  return LOOKS[String(key)] ?? LOOKS.upload;
}

const CAMERA_MOVES = "slow dolly in, slow dolly out, tracking shot following the action, orbit around the subject, crane up, low-angle push in, handheld follow, whip pan, overhead shot";

const LINE_MIN = 45;
const LINE_MAX = 100; // ~5.5 s of narration: one shot
/** Measured ElevenLabs pace at speed 1.05: about 17-18 characters a second. */
const CHARS_PER_SEC = 17;
/** Seconds of picture before each shot's line. The voice files add a natural ~0.5 s pause of their own. */
const BEAT_SEC = 0.3;
/** Characters of narration that fill `seconds` with `shots` moving shots, read at the normal pace. */
const narrationChars = (seconds: number, shots: number) => Math.round(Math.max(seconds * 0.8, seconds - BEAT_SEC * shots) * CHARS_PER_SEC);
const MIN_SHOT_SEC = 3.4; // a moving shot never shorter than this (keeps the 6 s clip worth its price)
const SIX_SEC_SHOT_MAX = 5.8; // shots up to this long use a 6 s clip
const TEN_SEC_SHOT_MAX = 9.9;
const SPEED_MIN = 0.9; // slowest narration that still sounds natural
const SPEED_MAX = 1.2; // ElevenLabs' fastest
const MAX_REFITS = 2;
/** Most narration that still fits the chosen length when read at the fastest natural pace (~20 characters a second). */
const FIT_CHARS_PER_SEC = 18.5;
const VOICE_SPEED = 1.05; // a touch quicker than default: social videos feel slow at 1.0

interface Scene {
  visual: string;
  line: string;
  talk: boolean;
  camera?: string;
  tts?: Submitted;
  audio?: string;
  dur?: number;
  sped?: boolean;
  lead?: number; // seconds of picture before the line starts
  clipSec?: "6" | "10";
  img?: Submitted;
  image?: string;
  clip?: Submitted;
  video?: string;
  avatar?: Submitted;
  trimmed?: boolean; // avatar clip done and being cut to the line
  mux?: Submitted;
  final?: string;
  voiceOver?: boolean; // lip-sync was skipped or failed
  added?: boolean; // a line the planner added to a user's script
}

interface StoryState {
  kind: "story";
  stage: "plan" | "scenes" | "join" | "captions";
  ref: string;
  plan?: Submitted;
  scenes: Scene[];
  speed?: number; // narration speed after fitting the chosen length
  refit?: boolean; // runs from before refits: narration already re-read once
  refits?: number; // times the narration was re-read to fit the length (at most MAX_REFITS)
  timed?: boolean; // every scene's length is set
  shortened?: boolean; // the plan was too long and went back once to be tightened
  cast?: string; // recurring side characters and objects, described once so every scene draws them the same
  join?: Submitted;
  joined?: string;
  caption?: Submitted;
  progress: string;
  lastPoll?: number;
}

const PLANNER = `You write short animated story videos for social media, like the viral AI animated shorts: the story
HAPPENS on screen in a sequence of cinematic scenes while a narrator tells it. One original main character stars.
Turn the user's idea into exactly N scenes, in story order, with about CHARS characters of narration in total.
Reply with JSON only, no code fences:
{"cast":"...","scenes":[{"visual":"...","line":"...","talk":false,"camera":"..."}]}
- "cast": one or two sentences that pin down every recurring side character, animal and key object, exactly (species,
  breed, colours, size, clothing, hair, materials), e.g. "Pip: a small bright-green parrot with a red forehead; the
  shop owner: a tall thin old man with a grey beard and a brown leather apron". Every scene uses them exactly so.
  Not the main character (they come from a reference image). Empty if there are none.
- The idea may be one vague sentence. Then invent a fun, specific mini-story around it: a scroll-stopping hook in scene 1,
  concrete places and moments, the character's personality, rising tension or surprise, and a twist, punchline or payoff
  in the last scene. Never pad with filler like "let's get started".
- "line": the narration heard over that scene, ${LINE_MIN}-${LINE_MAX} characters. A gripping storyteller voice: short,
  vivid sentences that flow from scene to scene as one continuous story. Tell it in first person ("I") when the idea is
  told as I/my, otherwise in third person using the character's name. If the user quoted words, use them exactly.
- "visual": what HAPPENS on screen in that moment, in one sentence: the event itself, who does what, their reactions,
  any other people, animals or objects involved (invented, described the same way every time they appear), the
  setting and lighting. Show, don't tell: the picture acts out what the line says; never the character standing and
  explaining it. Think like a film director: a striking establishing shot, then varied shots (wide, medium,
  close-up reaction, over-the-shoulder, a close insert of a key object), ending on a memorable final image. The main
  character is in most scenes, not necessarily all. If a note, sign or screen with words matters to the story, put
  its exact words in quotes; otherwise no writing anywhere. No logos or real people.
- "talk": false for every scene: the narration plays over the action. ONLY if the user explicitly asks for the
  character speaking to camera (e.g. "to camera", "vlog", "talking head") may some scenes be true, at most half of
  them; then the line is what the character says to camera, facing it in a medium close-up.
- "camera": the camera move for the scene, one of: ${CAMERA_MOVES}.
Never depict real, identifiable people, minors in any suggestive context, sexual content or graphic violence.`;

function cut(s: unknown, max: number) {
  return String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function parsePlan(text: string, n: number): Scene[] | null {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    const raw = (JSON.parse(m[0]) as { scenes?: unknown[] }).scenes;
    if (!Array.isArray(raw)) return null;
    const scenes = raw
      .map((x) => x as Record<string, unknown>)
      .map((x) => ({ visual: cut(x.visual, 400), line: cut(x.line, LINE_MAX + 30), talk: x.talk === true, camera: cut(x.camera, 60) || undefined }))
      .filter((x) => x.visual && x.line.length >= 3)
      .slice(0, n);
    return scenes.length ? capTalk(scenes) : null;
  } catch {
    return null;
  }
}

function parseCast(text: string): string | undefined {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return undefined;
  try {
    return cut((JSON.parse(m[0]) as { cast?: unknown }).cast, 500) || undefined;
  } catch {
    return undefined;
  }
}

/** The story is shown, not told: at most half of the scenes may be the character talking to camera. */
export function capTalk<T extends { talk: boolean }>(scenes: T[]): T[] {
  let left = Math.ceil(scenes.length / 2);
  return scenes.map((s) => (s.talk && left-- > 0 ? s : { ...s, talk: false }));
}

/** Seconds of speech, from ElevenLabs word timestamps (several shapes seen), else estimated from the text. */
function speechSeconds(result: Record<string, unknown>, text: string): number {
  let max = 0;
  const walk = (v: unknown, key = "") => {
    if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => walk(x, k));
    else if (typeof v === "number" && /end/i.test(key) && v > max && v < 600) max = v;
  };
  walk(result.timestamps);
  return max > 0 ? max : text.length / 14;
}

function scenePrompt(s: Scene, aspect: string, lookKey: unknown, cast?: string) {
  return (
    `${look(lookKey).frame}. Keep the art style of the reference image, and whenever the main character is in the shot, ` +
    `they look exactly like the reference (same face, hairstyle, outfit and proportions). The scene: ${s.visual}` +
    (cast ? ` Anyone or anything below that appears looks exactly as described: ${cast}` : "") +
    (s.talk
      ? " They face the camera, medium close-up, face and mouth clearly visible, mouth gently closed."
      : " Caught mid-action, expressive poses, a moment from a film, not a posed portrait.") +
    ` One ${aspect} frame. No captions, subtitles or watermark.` +
    (/"[^"]+"/.test(s.visual)
      ? " The only writing in the image is the quoted words, spelled exactly."
      : " No text, labels, signs or writing anywhere in the image.")
  );
}

function motionPrompt(s: Scene, lookKey: unknown) {
  const camera = s.camera ? `Camera: ${s.camera}. ` : "Camera: slow cinematic dolly in. ";
  return (
    `${camera}${s.visual} ${look(lookKey).motion}. The characters act the moment out with clear, expressive movement ` +
    `and reactions; dynamic but smooth. Nobody speaks; mouths stay closed.`
  );
}

function avatarPrompt(s: Scene) {
  return (
    `Talking to camera with natural, expressive facial expressions, lively eyebrows and hand gestures that match the words, ` +
    `subtle body movement, slow cinematic push-in. Mood and setting: ${s.visual}`
  );
}

function voiceOverClip(s: Scene, lookKey: unknown) {
  const seconds = s.clipSec ?? ((s.dur ?? 10) + (s.lead ?? 0) <= SIX_SEC_SHOT_MAX ? "6" : "10");
  return submit(FAL_MODELS.sceneClip, { prompt: motionPrompt(s, lookKey), image_url: s.image, duration: seconds });
}

const SCRIPTED = `You plan the shots for a short animated story video starring one original character: the story HAPPENS
on screen while the lines are heard over it. The user wrote numbered script lines; each is heard word for word, in
order. Never change, merge, split or drop a user line.
Reply with JSON only, no code fences: {"cast":"...","scenes":[...]} where "cast" pins down every recurring side
character, animal and key object exactly (species, colours, size, clothing), so they look the same in every scene (not
the main character; empty if none), and each scene is either
  {"user":1,"visual":"...","talk":false,"camera":"..."}     a user line, by its number
  {"line":"...","visual":"...","talk":false,"camera":"..."} a NEW line you write (only when told you may add scenes)
- "visual": what HAPPENS on screen while that line is heard, in one sentence, built from the user's bracketed
  description: the event itself, who does what, reactions, other people or objects involved (described the same way
  each time), setting, lighting. Show, don't tell: act out what the line says. Think like a film director: a
  striking opening image, varied shots (wide, medium, close-up reaction, close insert of an object), a memorable final
  image. If a note, sign or card is shown, put the exact words it shows (taken from the line) in quotes. No logos or
  real people.
- "talk": false (the line plays over the action), unless the user's bracket says the character says it to camera
  (e.g. "to camera", "talking head", "vlog"); then true, framed facing the camera in a medium close-up.
- "camera": the camera move for the scene, one of: ${CAMERA_MOVES}.
- New lines (${LINE_MIN}-${LINE_MAX} characters) must fit the user's story and voice: set it up, bridge gaps, or add a payoff.
Never depict real, identifiable people, minors in any suggestive context, sexual content or graphic violence.`;

/**
 * With a user-written script the user's lines are always spoken exactly, in order: the model only adds shots and, for a
 * short script, extra scenes around them. Anything malformed falls back to one scene per user line.
 */
const TO_CAMERA = /to (the )?camera|talking head|vlog/i;

export function applyScript(text: string, script: ScriptLine[], maxScenes: number): Scene[] {
  const plain = script.map((s) => ({
    line: s.line,
    visual: s.hint || "the character in a fitting setting",
    talk: TO_CAMERA.test(s.hint ?? ""),
  }));
  const planned = parsePlanLoose(text);
  if (!planned) return capTalk(plain);
  const out: Scene[] = [];
  let next = 0;
  let extra = maxScenes - script.length;
  for (const p of planned) {
    if (p.user != null) {
      if (p.user !== next + 1) return capTalk(plain); // out of order or repeated: don't trust the plan
      out.push({ line: script[next].line, visual: p.visual || plain[next].visual, talk: p.talk, camera: p.camera });
      next++;
    } else if (p.line && extra > 0) {
      out.push({ line: p.line, visual: p.visual || "the character in a fitting setting", talk: p.talk, camera: p.camera, added: true });
      extra--;
    }
  }
  return capTalk(next === script.length ? out : plain);
}

function parsePlanLoose(text: string): { visual: string; talk: boolean; user: number | null; line: string; camera?: string }[] | null {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    const raw = (JSON.parse(m[0]) as { scenes?: unknown[] }).scenes;
    if (!Array.isArray(raw)) return null;
    return raw
      .map((x) => x as Record<string, unknown>)
      .map((x) => ({
        visual: cut(x.visual, 400),
        talk: x.talk === true,
        user: Number.isInteger(x.user) ? Number(x.user) : null,
        line: cut(x.line, LINE_MAX + 30),
        camera: cut(x.camera, 60) || undefined,
      }));
  } catch {
    return null;
  }
}

/** A script well short of the chosen length may be filled out with new scenes around the user's lines. */
function scriptedRequest(prompt: string, script: ScriptLine[], seconds: number, maxScenes: number) {
  const spoken = script.reduce((n, l) => n + l.line.length, 0);
  const target = narrationChars(seconds, maxScenes);
  const room = maxScenes - script.length;
  const fill = spoken < target * 0.75 && room > 0;
  return (
    `${prompt}\n\nThere are ${script.length} numbered lines (${spoken} characters spoken). ` +
    (fill
      ? `The video should be about ${seconds} seconds (~${target} characters), so add up to ${room} new scenes before, between ` +
        `or after the user's lines (about ${target - spoken} characters in total), keeping every user line, in order.`
      : `Return exactly ${script.length} scenes, one per user line, in order, and no new lines.`)
  );
}

/** Tells the planner who the character is, so the story uses their name rather than inventing one. */
function characterNote(name: unknown) {
  const n = cut(name, 40);
  return n ? `\n\nThe character is called ${n}. Use that name if the story names them.` : "";
}

const SHORTEN = `You tighten the narration of a short animated story video. You get its scenes as JSON. Rewrite only the
"line" fields so all lines together have at most LIMIT characters: keep every scene, its order, the hook, the story and
the payoff, cutting filler words. Keep "visual", "talk" and "camera" unchanged. Reply with the same JSON only, no code
fences: {"scenes":[{"visual":"...","line":"...","talk":false,"camera":"..."}]}`;

const chars = (scenes: { line: string }[]) => scenes.reduce((n, s) => n + s.line.length, 0);

/**
 * Last resort so a video is never longer than chosen: drops scenes from the middle (never the hook or the ending, and
 * never a line the user wrote) until the narration fits.
 */
export function fitLength<T extends { line: string; added?: boolean }>(scenes: T[], maxChars: number, scripted: boolean): T[] {
  const out = [...scenes];
  while (chars(out) > maxChars) {
    let drop = -1;
    for (let i = out.length - 2; i >= 1; i--) if (!scripted || out[i].added) { drop = i; break; }
    if (drop < 0) break;
    out.splice(drop, 1);
  }
  return out;
}

export async function startStory(gen: Generation, ref: string): Promise<StepResult> {
  const n = Number(gen.params.scenes);
  const script = userScript(gen.prompt);
  const job = await submit(FAL_MODELS.storyPlanner, {
    model: FAL_MODELS.storyPlannerModel,
    system_prompt: script.length
      ? SCRIPTED
      : PLANNER.replace("exactly N scenes", `exactly ${n} scenes`)
          .replace("about CHARS", `about ${narrationChars(Number(gen.params.seconds), n)}`),
    prompt:
      (script.length ? scriptedRequest(gen.prompt, script, Number(gen.params.seconds), n) : `Idea: ${gen.prompt}`) +
      characterNote(gen.params.character),
    max_tokens: 2500,
    temperature: 0.7,
  });
  const st: StoryState = { kind: "story", stage: "plan", ref, plan: job, scenes: [], progress: "Writing the scenes…" };
  return { state: "running", provider_state: st as unknown as Record<string, unknown> };
}

/** Advances one scene as far as its finished jobs allow. Returns an error message if the scene can't be made. */
async function advanceScene(s: Scene, i: number, st: StoryState, voice: string, lookKey: unknown): Promise<string | null> {
  const all = st.scenes;
  const speed = st.speed ?? VOICE_SPEED;
  if (s.final) return null;

  if (s.tts && !s.audio) {
    const c = await check(s.tts);
    if ("failed" in c) return `voice: ${c.failed}`;
    if (c.done) {
      const audio = firstUrl(c.result, "audio");
      if (!audio) return "voice: no audio";
      const dur = speechSeconds(c.result, s.line);
      if (dur > TEN_SEC_SHOT_MAX - 0.1 && !s.sped && speed < SPEED_MAX) {
        // Too long for one shot (a 10 s clip): read it again a little faster.
        s.sped = true;
        s.tts = await submit(FAL_MODELS.tts, ttsInput(s, i, all, voice, Math.min(SPEED_MAX, speed * (dur / 9.5) * 1.02)));
      } else {
        s.audio = audio;
        s.dur = dur;
      }
    }
  }
  if (s.img && !s.image) {
    const c = await check(s.img);
    if ("failed" in c) return `start frame: ${c.failed}`;
    if (c.done) {
      s.image = firstUrl(c.result, "images") ?? undefined;
      if (!s.image) return "start frame: no image";
    }
  }
  // Shots start once every scene's length is known (timeScenes).
  if (st.timed && s.audio && s.image && !s.avatar && !s.clip && !s.trimmed) {
    if (s.talk && (s.dur ?? 0) >= 1) s.avatar = await submit(FAL_MODELS.avatar, { image_url: s.image, audio_url: s.audio, prompt: avatarPrompt(s) });
    else s.clip = await voiceOverClip(s, lookKey);
  }
  if (s.avatar && !s.final && !s.clip && !s.trimmed) {
    const c = await check(s.avatar);
    if ("failed" in c || (c.done && !firstUrl(c.result, "video"))) {
      // Keep the scene as voice-over over a moving shot rather than fail the whole video.
      console.warn("story avatar fell back to voice-over", "failed" in c ? c.failed : "no video");
      s.voiceOver = true;
      s.clip = await voiceOverClip(s, lookKey);
    } else if (c.done) {
      // The avatar pads its clip ~1.5 s past the voice: trim it to the line (free) so scenes run back to back.
      s.video = firstUrl(c.result, "video")!;
      s.mux = await submit(FAL_MODELS.muxAudio, { video_url: s.video, audio_url: s.audio, video_fill: "freeze" });
      s.avatar = undefined;
      s.trimmed = true;
    }
  }
  if (s.clip && !s.video) {
    const c = await check(s.clip);
    if ("failed" in c) return `clip: ${c.failed}`;
    if (c.done) {
      s.video = firstUrl(c.result, "video") ?? undefined;
      if (!s.video) return "clip: no video";
      // The clip is cut to its beat + line: the line starts after the beat, and the scene ends when the line does.
      s.mux = await submit(FAL_MODELS.muxAudio, {
        video_url: s.video,
        audio_url: s.audio,
        video_fill: "freeze",
        ...(s.lead ? { start_offset: Math.round(s.lead * 100) / 100 } : {}),
      });
    }
  }
  if (s.mux && !s.final) {
    const c = await check(s.mux);
    if ("failed" in c && s.trimmed) {
      s.final = s.video; // trimming is cosmetic: keep the untrimmed avatar clip
      return null;
    }
    if ("failed" in c) return `voice-over: ${c.failed}`;
    if (c.done) {
      s.final = firstUrl(c.result, "video") ?? undefined;
      if (!s.final) return "voice-over: no video";
    }
  }
  return null;
}

/**
 * Once every line has been read: makes the scenes add up to exactly `seconds`. Narration that is too long or too short
 * for the chosen length is read again once, faster or slower (0.9-1.2×). Then the time left over becomes a silent beat
 * at the start of the moving shots (each at least MIN_SHOT_SEC, kept within a 6 s clip where it can be). Talking scenes
 * last as long as their line, because the lips follow it from the first frame.
 */
async function timeScenes(st: StoryState, seconds: number, voice: string) {
  const scenes = st.scenes;
  const spoken = scenes.reduce((n, s) => n + (s.dur ?? 0), 0);
  const shots = scenes.filter((s) => !s.talk);
  const ideal = seconds - BEAT_SEC * shots.length;
  const speed = st.speed ?? VOICE_SPEED;
  const refits = st.refits ?? (st.refit ? 1 : 0);
  if (refits < MAX_REFITS) {
    // ElevenLabs' speed setting changes the length more than proportionally, so each correction is damped.
    const fix = speed * Math.pow(spoken / ideal, 0.8);
    let next = speed;
    if (spoken > seconds - 0.1 * shots.length) next = Math.min(SPEED_MAX, fix);
    else if (spoken < ideal * 0.93) next = Math.max(SPEED_MIN, fix);
    if (Math.abs(next - speed) > 0.02) {
      st.refits = refits + 1;
      st.speed = Math.round(next * 100) / 100;
      await Promise.all(
        scenes.map(async (s, i) => {
          s.audio = undefined;
          s.dur = undefined;
          s.sped = false;
          s.tts = await submit(FAL_MODELS.tts, ttsInput(s, i, scenes, voice, st.speed));
        }),
      );
      st.progress = "Timing the voice to the video length…";
      return;
    }
  }
  let rest = seconds - spoken;
  for (const s of scenes) s.lead = 0;
  const give = (cap: (s: Scene) => number) => {
    for (let round = 0; round < 8 && rest > 0.01; round++) {
      const open = shots.filter((s) => cap(s) - (s.dur! + s.lead!) > 0.01);
      if (!open.length) return;
      const share = rest / open.length;
      for (const s of open) {
        const add = Math.min(share, cap(s) - (s.dur! + s.lead!));
        s.lead! += add;
        rest -= add;
      }
    }
  };
  give(() => MIN_SHOT_SEC); // no moving shot shorter than MIN_SHOT_SEC
  give((s) => Math.max(SIX_SEC_SHOT_MAX, s.dur! + s.lead!)); // then share the rest, within 6 s clips
  give(() => TEN_SEC_SHOT_MAX); // and only then let shots grow into 10 s clips
  for (const s of shots) {
    s.lead = Math.round(s.lead! * 100) / 100;
    s.clipSec = s.dur! + s.lead <= SIX_SEC_SHOT_MAX ? "6" : "10";
  }
  if (Math.abs(rest) > 0.3) console.warn("story length off by", rest.toFixed(1), "s");
  st.timed = true;
}

function ttsInput(s: Scene, i: number, all: Scene[], voice: string, speed = VOICE_SPEED) {
  return {
    text: s.line,
    voice,
    speed,
    timestamps: true,
    // Neighbouring lines keep the intonation continuous across scenes.
    ...(i > 0 ? { previous_text: all[i - 1].line } : {}),
    ...(i < all.length - 1 ? { next_text: all[i + 1].line } : {}),
  };
}

export async function pollStory(gen: Generation): Promise<StepResult> {
  const st = gen.provider_state as unknown as StoryState;
  if (st.lastPoll && Date.now() - st.lastPoll < 3000) return { state: "running", provider_state: gen.provider_state };
  const raw = gen.params as { seconds: number; voice: string; aspect: string; look?: string; captions: boolean; captionStyle?: keyof typeof CAPTION_STYLES; scenes: number };
  const p = { ...raw, captionStyle: raw.captionStyle ?? "pop" }; // runs started before styles existed
  const running = (): StepResult => ({ state: "running", provider_state: { ...st, lastPoll: Date.now() } as unknown as Record<string, unknown> });

  if (st.stage === "plan") {
    const c = await check(st.plan!);
    if ("failed" in c) return { state: "failed", error: "Writing the scenes failed." };
    if (!c.done) return running();
    const script = userScript(gen.prompt);
    const output = String(c.result.output ?? "");
    let scenes = script.length ? applyScript(output, script, p.scenes) : parsePlan(output, p.scenes);
    if (st.shortened && !scenes) scenes = st.scenes; // the tightened plan was unusable: keep the first one
    if (!scenes) return { state: "failed", error: "The scene writer returned something unusable." };
    st.cast ??= parseCast(output);
    const maxChars = p.seconds * FIT_CHARS_PER_SEC;
    if (!script.length && !st.shortened && chars(scenes) > maxChars) {
      // Too much narration for the chosen length: one cheap pass to tighten it.
      st.shortened = true;
      st.scenes = scenes;
      st.plan = await submit(FAL_MODELS.storyPlanner, {
        model: FAL_MODELS.storyPlannerModel,
        system_prompt: SHORTEN.replace("LIMIT", String(narrationChars(p.seconds, scenes.length))),
        prompt: JSON.stringify({ scenes: scenes.map(({ visual, line, talk, camera }) => ({ visual, line, talk, camera })) }),
        max_tokens: 2500,
        temperature: 0.3,
      });
      st.progress = "Tightening the script…";
      return running();
    }
    scenes = fitLength(scenes, maxChars, script.length > 0);
    st.scenes = scenes;
    // Start every scene's voice and start frame at once.
    await Promise.all(
      scenes.map(async (s, i) => {
        [s.tts, s.img] = await Promise.all([
          submit(FAL_MODELS.tts, ttsInput(s, i, scenes, p.voice)),
          submit(FAL_MODELS.imageWithRef, { prompt: scenePrompt(s, p.aspect, raw.look, st.cast), image_urls: [st.ref], aspect_ratio: p.aspect, resolution: "1K", num_images: 1 }),
        ]);
      }),
    );
    st.stage = "scenes";
    st.progress = `Making ${scenes.length} scenes…`;
    return running();
  }

  if (st.stage === "scenes") {
    const errors = await Promise.all(st.scenes.map((s, i) => advanceScene(s, i, st, p.voice, raw.look)));
    const err = errors.find(Boolean);
    if (err) {
      console.error("story scene failed", gen.id, err);
      return { state: "failed", error: "One of the scenes couldn't be made." };
    }
    if (!st.timed && st.scenes.every((s) => s.audio)) await timeScenes(st, p.seconds, p.voice);
    const done = st.scenes.filter((s) => s.final).length;
    if (st.timed) st.progress = `Scenes ready: ${done} of ${st.scenes.length}`;
    if (done < st.scenes.length) return running();
    const urls = st.scenes.map((s) => s.final!);
    if (urls.length === 1) st.joined = urls[0];
    else st.join = await submit(FAL_MODELS.joinVideos, { video_urls: urls });
    st.stage = "join";
    st.progress = "Putting the scenes together…";
    return running();
  }

  if (st.stage === "join") {
    if (!st.joined) {
      const c = await check(st.join!);
      if ("failed" in c) return { state: "failed", error: "Joining the scenes failed." };
      if (!c.done) return running();
      st.joined = firstUrl(c.result, "video") ?? undefined;
      if (!st.joined) return { state: "failed", error: "Joining the scenes returned no video." };
    }
    if (!p.captions) return { state: "done", output: { url: st.joined, kind: "video" } };
    st.caption = await submit(FAL_MODELS.captions, { video_url: st.joined, language: "en", ...captionInput(p.captionStyle, p.aspect) });
    st.stage = "captions";
    st.progress = "Adding captions…";
    return running();
  }

  // captions
  const c = await check(st.caption!);
  if ("failed" in c || (c.done && !firstUrl(c.result, "video"))) {
    // Captions are the last touch: deliver the finished video without them rather than lose it.
    console.error("story captions failed", gen.id, "failed" in c ? c.failed : "no video");
    return { state: "done", output: { url: st.joined!, kind: "video" } };
  }
  if (!c.done) return running();
  return { state: "done", output: { url: firstUrl(c.result, "video")!, kind: "video" } };
}
