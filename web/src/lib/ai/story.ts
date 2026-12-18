import "server-only";
import type { Generation } from "../store";
import { FAL_MODELS, check, firstUrl, submit, type Submitted } from "./fal";
import { captionInput, type CAPTION_STYLES } from "../captions";
import { userScript, type ScriptLine } from "../story-script";
import type { StepResult } from "./types";

/**
 * Full video ("story"): one prompt becomes a finished video with scenes, a human voice, lip-sync and captions.
 *
 *   1. plan      a small LLM splits the prompt into scenes: what we see + the spoken line
 *   2. scenes    per scene, in parallel: voice (ElevenLabs) + start frame with the character (Nano Banana 2 edit), then
 *                - talking scenes: Kling AI Avatar animates the frame FROM the voice, so the lips follow the audio and
 *                  the clip ends exactly when the line ends (no dead air)
 *                - action scenes: a 6 or 10 s clip (Hailuo 2.3 Fast) with the line as voice-over, cut to the line's length
 *                  (also the fallback if the avatar fails)
 *   3. join      clips joined in order (free ffmpeg endpoint)
 *   4. captions  word-by-word captions burned in (auto-subtitle)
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

const CAMERA_MOVES = "slow dolly in, slow dolly out, tracking shot following the character, orbit around the character, crane up, low-angle push in, handheld follow, whip pan";

const LINE_MAX = 140; // ~8 s of speech
/** Measured ElevenLabs pace at speed 1.05: about 17-18 characters a second. */
const CHARS_PER_SEC = 17;
const VOICE_SPEED = 1.05; // a touch quicker than default: social videos feel slow at 1.0
const SHORT_CLIP_MAX_SEC = 5.5; // lines up to this long get a 6 s clip

interface Scene {
  visual: string;
  line: string;
  talk: boolean;
  camera?: string;
  tts?: Submitted;
  audio?: string;
  dur?: number;
  sped?: boolean;
  img?: Submitted;
  image?: string;
  clip?: Submitted;
  video?: string;
  avatar?: Submitted;
  trimmed?: boolean; // avatar clip done and being cut to the line
  mux?: Submitted;
  final?: string;
  voiceOver?: boolean; // lip-sync was skipped or failed
}

interface StoryState {
  kind: "story";
  stage: "plan" | "scenes" | "join" | "captions";
  ref: string;
  plan?: Submitted;
  scenes: Scene[];
  join?: Submitted;
  joined?: string;
  caption?: Submitted;
  progress: string;
  lastPoll?: number;
}

const PLANNER = `You write short vertical videos for social media, starring one original character.
Turn the user's idea into about N scenes (at most MAX), in story order, with about CHARS characters of spoken lines in
total. Reply with JSON only, no code fences:
{"scenes":[{"visual":"...","line":"...","talk":true,"camera":"..."}]}
- The idea may be one vague sentence. Then invent a fun, specific mini-story around it: a scroll-stopping hook in scene 1,
  concrete places and moments, the character's personality, a little tension or surprise, and a twist, punchline or
  payoff in the last scene. Never pad with filler like "let's get started".
- "line": what is heard in that scene, 40-${LINE_MAX} characters, sounding like a real creator talking: casual, specific,
  short sentences. If the user quoted words, use them exactly. Together the lines tell the whole story.
- Think like a film director: open with a striking establishing shot when it fits, vary shot sizes (wide, medium,
  close-up, low angle, over-the-shoulder), and end on a memorable final image.
- "talk": true when the character is on screen saying the line to camera; false for a cinematic action scene where the
  line is voice-over (moving, exploring, reacting). Use talk for about half of the scenes, alternating with action.
- "camera": the camera move for the scene, one of: ${CAMERA_MOVES}.
- "visual": one sentence for the image and motion of that scene: setting, action, framing, lighting. Keep the same
  character, outfit and art style in every scene; vary the shots. When talk is true, frame the character facing the camera,
  medium close-up, face clearly visible. If a note, sign or card is shown, put the exact words it shows in quotes in
  the visual. No logos or real people.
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
      .map((x) => ({ visual: cut(x.visual, 400), line: cut(x.line, LINE_MAX + 20), talk: x.talk !== false, camera: cut(x.camera, 60) || undefined }))
      .filter((x) => x.visual && x.line.length >= 3)
      .slice(0, n);
    return scenes.length ? scenes : null;
  } catch {
    return null;
  }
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

function scenePrompt(s: Scene, aspect: string, lookKey: unknown) {
  return (
    `${look(lookKey).frame}. Using the character from the reference image (same face, hairstyle, outfit, proportions and ` +
    `art style): ${s.visual}` +
    (s.talk ? " They face the camera, medium close-up, face and mouth clearly visible, mouth gently closed." : "") +
    ` One ${aspect} frame. No captions, subtitles or watermark.` +
    (/"[^"]+"/.test(s.visual)
      ? " The only writing in the image is the quoted words, spelled exactly."
      : " No text, labels, signs or writing anywhere in the image.")
  );
}

function motionPrompt(s: Scene, lookKey: unknown) {
  const camera = s.camera ? `Camera: ${s.camera}. ` : "Camera: slow cinematic dolly in. ";
  return `${camera}${s.visual} ${look(lookKey).motion}, dynamic but smooth movement. Nobody speaks; mouths stay closed.`;
}

function avatarPrompt(s: Scene) {
  return (
    `Talking to camera with natural, expressive facial expressions, lively eyebrows and hand gestures that match the words, ` +
    `subtle body movement, slow cinematic push-in. Mood and setting: ${s.visual}`
  );
}

function voiceOverClip(s: Scene, lookKey: unknown) {
  const seconds = (s.dur ?? 10) <= SHORT_CLIP_MAX_SEC ? "6" : "10";
  return submit(FAL_MODELS.sceneClip, { prompt: motionPrompt(s, lookKey), image_url: s.image, duration: seconds });
}

const SCRIPTED = `You plan the shots for a short vertical video starring one original character. The user wrote numbered
script lines; each is spoken word for word, in order. Never change, merge, split or drop a user line.
Reply with JSON only, no code fences: {"scenes":[...]} where each scene is either
  {"user":1,"visual":"...","talk":true,"camera":"..."}     a user line, by its number
  {"line":"...","visual":"...","talk":true,"camera":"..."} a NEW line you write (only when told you may add scenes)
- Think like a film director: varied shot sizes and angles, a striking opening image and a memorable final one.
- "talk": true when the character says the line on screen to camera; false for a cinematic action scene where it is
  voice-over. Follow the user's description in brackets (e.g. "voice-over", "to camera", running). Otherwise use talk for
  about half of the scenes, alternating with action.
- "camera": the camera move for the scene, one of: ${CAMERA_MOVES}.
- "visual": one sentence for that scene's image and motion, built from the user's bracketed description: setting,
  action, framing, lighting. Same character, outfit and art style throughout; vary the shots. When talk is true, frame
  the character facing the camera, medium close-up, face clearly visible. If a note, sign or card is shown, put the exact
  words it shows (taken from the line) in quotes. No logos or real people.
- New lines (40-${LINE_MAX} characters) must fit the user's story and voice: set it up, bridge gaps, or add a payoff.
Never depict real, identifiable people, minors in any suggestive context, sexual content or graphic violence.`;

/**
 * With a user-written script the user's lines are always spoken exactly, in order: the model only adds shots and, for a
 * short script, extra scenes around them. Anything malformed falls back to one scene per user line.
 */
export function applyScript(text: string, script: ScriptLine[], maxScenes: number): Scene[] {
  const plain = script.map((s) => ({
    line: s.line,
    visual: s.hint || "the character in a fitting setting",
    talk: !/voice-?over/i.test(s.hint ?? ""),
  }));
  const planned = parsePlanLoose(text);
  if (!planned) return plain;
  const out: Scene[] = [];
  let next = 0;
  let extra = maxScenes - script.length;
  for (const p of planned) {
    if (p.user != null) {
      if (p.user !== next + 1) return plain; // out of order or repeated: don't trust the plan
      out.push({ line: script[next].line, visual: p.visual || plain[next].visual, talk: p.talk, camera: p.camera });
      next++;
    } else if (p.line && extra > 0) {
      out.push({ line: p.line, visual: p.visual || "the character in a fitting setting", talk: p.talk, camera: p.camera });
      extra--;
    }
  }
  return next === script.length ? out : plain;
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
        talk: x.talk !== false,
        user: Number.isInteger(x.user) ? Number(x.user) : null,
        line: cut(x.line, LINE_MAX + 20),
        camera: cut(x.camera, 60) || undefined,
      }));
  } catch {
    return null;
  }
}

/** A script well short of the chosen length may be filled out with new scenes around the user's lines. */
function scriptedRequest(prompt: string, script: ScriptLine[], seconds: number, maxScenes: number) {
  const spoken = script.reduce((n, l) => n + l.line.length, 0);
  const target = seconds * CHARS_PER_SEC;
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

export async function startStory(gen: Generation, ref: string): Promise<StepResult> {
  const n = Number(gen.params.scenes);
  const script = userScript(gen.prompt);
  const job = await submit(FAL_MODELS.storyPlanner, {
    model: FAL_MODELS.storyPlannerModel,
    system_prompt: script.length
      ? SCRIPTED
      : PLANNER.replace("about N scenes", `about ${n} scenes`)
          .replace("at most MAX", `at most ${n + 1}`)
          .replace("about CHARS", `about ${Math.round(Number(gen.params.seconds) * CHARS_PER_SEC)}`),
    prompt:
      (script.length ? scriptedRequest(gen.prompt, script, Number(gen.params.seconds), n + 1) : `Idea: ${gen.prompt}`) +
      characterNote(gen.params.character),
    max_tokens: 2500,
    temperature: 0.7,
  });
  const st: StoryState = { kind: "story", stage: "plan", ref, plan: job, scenes: [], progress: "Writing the scenes…" };
  return { state: "running", provider_state: st as unknown as Record<string, unknown> };
}

/** Advances one scene as far as its finished jobs allow. Returns an error message if the scene can't be made. */
async function advanceScene(s: Scene, i: number, all: Scene[], voice: string, lookKey: unknown): Promise<string | null> {
  if (s.final) return null;

  if (s.tts && !s.audio) {
    const c = await check(s.tts);
    if ("failed" in c) return `voice: ${c.failed}`;
    if (c.done) {
      const audio = firstUrl(c.result, "audio");
      if (!audio) return "voice: no audio";
      const dur = speechSeconds(c.result, s.line);
      if (dur > 9.8 && !s.sped) {
        // Too long for a scene (and for a 10 s action clip): read it again a little faster (ElevenLabs allows up to 1.2×).
        s.sped = true;
        s.tts = await submit(FAL_MODELS.tts, ttsInput(s, i, all, voice, Math.min(1.2, VOICE_SPEED * (dur / 9.5) * 1.02)));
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
  if (s.audio && s.image && !s.avatar && !s.clip && !s.trimmed) {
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
      // The clip is cut to the line's length, so a scene never runs on in silence.
      s.mux = await submit(FAL_MODELS.muxAudio, { video_url: s.video, audio_url: s.audio, video_fill: "freeze" });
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
  const raw = gen.params as { voice: string; aspect: string; look?: string; captions: boolean; captionStyle?: keyof typeof CAPTION_STYLES; scenes: number };
  const p = { ...raw, captionStyle: raw.captionStyle ?? "pop" }; // runs started before styles existed
  const running = (): StepResult => ({ state: "running", provider_state: { ...st, lastPoll: Date.now() } as unknown as Record<string, unknown> });

  if (st.stage === "plan") {
    const c = await check(st.plan!);
    if ("failed" in c) return { state: "failed", error: "Writing the scenes failed." };
    if (!c.done) return running();
    const script = userScript(gen.prompt);
    const output = String(c.result.output ?? "");
    const scenes = script.length ? applyScript(output, script, p.scenes + 1) : parsePlan(output, p.scenes + 1);
    if (!scenes) return { state: "failed", error: "The scene writer returned something unusable." };
    st.scenes = scenes;
    // Start every scene's voice and start frame at once.
    await Promise.all(
      scenes.map(async (s, i) => {
        [s.tts, s.img] = await Promise.all([
          submit(FAL_MODELS.tts, ttsInput(s, i, scenes, p.voice)),
          submit(FAL_MODELS.imageWithRef, { prompt: scenePrompt(s, p.aspect, raw.look), image_urls: [st.ref], aspect_ratio: p.aspect, resolution: "1K", num_images: 1 }),
        ]);
      }),
    );
    st.stage = "scenes";
    st.progress = `Making ${scenes.length} scenes…`;
    return running();
  }

  if (st.stage === "scenes") {
    const errors = await Promise.all(st.scenes.map((s, i) => advanceScene(s, i, st.scenes, p.voice, raw.look)));
    const err = errors.find(Boolean);
    if (err) {
      console.error("story scene failed", gen.id, err);
      return { state: "failed", error: "One of the scenes couldn't be made." };
    }
    const done = st.scenes.filter((s) => s.final).length;
    st.progress = `Scenes ready: ${done} of ${st.scenes.length}`;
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
