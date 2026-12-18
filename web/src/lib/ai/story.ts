import "server-only";
import type { Generation } from "../store";
import { FAL_MODELS, check, firstUrl, submit, type Submitted } from "./fal";
import type { StepResult } from "./types";

/**
 * Full video ("story"): one prompt becomes a finished video with scenes, a human voice, lip-sync and captions.
 *
 *   1. plan      a small LLM splits the prompt into scenes: what we see + the spoken line
 *   2. scenes    per scene, in parallel: voice (ElevenLabs) + start frame with the character (Nano Banana 2 edit)
 *                → 6 or 10 s clip sized to the line (Hailuo 2.3 Fast) → lip-sync the line onto the clip (Kling
 *                LipSync); scenes without a visible speaker, or where lip-sync fails, get the line as voice-over
 *   3. join      clips joined in order (free ffmpeg endpoint)
 *   4. captions  word-by-word captions burned in (auto-subtitle)
 *
 * Every step is a fal queue job; each browser poll advances whatever is ready, so no request waits on a model.
 */

const LINE_MAX = 125; // ~9.5 s of speech: fits a 10 s clip
const SHORT_CLIP_MAX_SEC = 5.5; // lines up to this long get a 6 s clip

interface Scene {
  visual: string;
  line: string;
  talk: boolean;
  tts?: Submitted;
  audio?: string;
  dur?: number;
  sped?: boolean;
  img?: Submitted;
  image?: string;
  clip?: Submitted;
  video?: string;
  sync?: Submitted;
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
Turn the user's idea into exactly N scenes, in story order. Reply with JSON only, no code fences:
{"scenes":[{"visual":"...","line":"...","talk":true}]}
- "line": what is heard in that scene, 40-${LINE_MAX} characters, natural spoken English. If the user wrote the exact words,
  use their words, split across scenes. Together the lines tell the whole story, with a strong hook in scene 1.
- "talk": true when the character is on screen saying the line to camera (use for most scenes); false for a scene where the
  line is voice-over over action (the character's face may not be visible).
- "visual": one sentence for the image and motion of that scene: setting, action, framing, lighting. Keep the same
  character, outfit and art style in every scene; vary the shots. When talk is true, frame the character facing the camera,
  medium close-up, face clearly visible. No on-screen text, logos or other real people.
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
      .map((x) => ({ visual: cut(x.visual, 400), line: cut(x.line, LINE_MAX + 20), talk: x.talk !== false }))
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

function scenePrompt(s: Scene, aspect: string) {
  return (
    `Using the character from the reference image (same face, hairstyle, outfit, proportions and art style): ${s.visual}` +
    (s.talk ? " They face the camera, medium close-up, face and mouth clearly visible." : "") +
    ` Single cinematic ${aspect} frame, no text, no watermark.`
  );
}

function motionPrompt(s: Scene) {
  return s.talk
    ? `${s.visual} The character looks into the camera and talks naturally, with expressive face and small hand gestures. Steady camera, face clearly visible.`
    : `${s.visual} Smooth natural motion, cinematic camera.`;
}

export async function startStory(gen: Generation, ref: string): Promise<StepResult> {
  const n = Number(gen.params.scenes);
  const job = await submit(FAL_MODELS.storyPlanner, {
    model: FAL_MODELS.storyPlannerModel,
    system_prompt: PLANNER.replace("exactly N scenes", `exactly ${n} scenes`),
    prompt: `Idea: ${gen.prompt}`,
    max_tokens: 2500,
    temperature: 0.7,
  });
  const st: StoryState = { kind: "story", stage: "plan", ref, plan: job, scenes: [], progress: "Writing the scenes…" };
  return { state: "running", provider_state: st as unknown as Record<string, unknown> };
}

/** Advances one scene as far as its finished jobs allow. Returns an error message if the scene can't be made. */
async function advanceScene(s: Scene, i: number, all: Scene[], voice: string): Promise<string | null> {
  if (s.final) return null;

  if (s.tts && !s.audio) {
    const c = await check(s.tts);
    if ("failed" in c) return `voice: ${c.failed}`;
    if (c.done) {
      const audio = firstUrl(c.result, "audio");
      if (!audio) return "voice: no audio";
      const dur = speechSeconds(c.result, s.line);
      if (dur > 9.8 && !s.sped) {
        // Too long for a 10 s clip: read it again a little faster (ElevenLabs allows up to 1.2×).
        s.sped = true;
        s.tts = await submit(FAL_MODELS.tts, ttsInput(s, i, all, voice, Math.min(1.2, (dur / 9.5) * 1.02)));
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
  if (s.audio && s.image && !s.clip) {
    const seconds = (s.dur ?? 10) <= SHORT_CLIP_MAX_SEC ? "6" : "10";
    s.clip = await submit(FAL_MODELS.sceneClip, { prompt: motionPrompt(s), image_url: s.image, duration: seconds });
  }
  if (s.clip && !s.video) {
    const c = await check(s.clip);
    if ("failed" in c) return `clip: ${c.failed}`;
    if (c.done) {
      s.video = firstUrl(c.result, "video") ?? undefined;
      if (!s.video) return "clip: no video";
      if (s.talk && (s.dur ?? 0) >= 2) s.sync = await submit(FAL_MODELS.lipsync, { video_url: s.video, audio_url: s.audio });
      else s.mux = await submit(FAL_MODELS.muxAudio, { video_url: s.video, audio_url: s.audio, video_fill: "freeze" });
    }
  }
  if (s.sync && !s.final) {
    const c = await check(s.sync);
    if ("failed" in c || (c.done && !firstUrl(c.result, "video"))) {
      // No face found, odd size, …: keep the scene with the line as voice-over rather than fail the whole video.
      console.warn("story lipsync fell back to voice-over", "failed" in c ? c.failed : "no video");
      s.sync = undefined;
      s.voiceOver = true;
      s.mux = await submit(FAL_MODELS.muxAudio, { video_url: s.video, audio_url: s.audio, video_fill: "freeze" });
    } else if (c.done) {
      s.final = firstUrl(c.result, "video")!;
    }
  }
  if (s.mux && !s.final) {
    const c = await check(s.mux);
    if ("failed" in c) return `voice-over: ${c.failed}`;
    if (c.done) {
      s.final = firstUrl(c.result, "video") ?? undefined;
      if (!s.final) return "voice-over: no video";
    }
  }
  return null;
}

function ttsInput(s: Scene, i: number, all: Scene[], voice: string, speed = 1) {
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
  const p = gen.params as { voice: string; aspect: string; captions: boolean; scenes: number };
  const running = (): StepResult => ({ state: "running", provider_state: { ...st, lastPoll: Date.now() } as unknown as Record<string, unknown> });

  if (st.stage === "plan") {
    const c = await check(st.plan!);
    if ("failed" in c) return { state: "failed", error: "Writing the scenes failed." };
    if (!c.done) return running();
    const scenes = parsePlan(String(c.result.output ?? ""), p.scenes);
    if (!scenes) return { state: "failed", error: "The scene writer returned something unusable." };
    st.scenes = scenes;
    // Start every scene's voice and start frame at once.
    await Promise.all(
      scenes.map(async (s, i) => {
        [s.tts, s.img] = await Promise.all([
          submit(FAL_MODELS.tts, ttsInput(s, i, scenes, p.voice)),
          submit(FAL_MODELS.imageWithRef, { prompt: scenePrompt(s, p.aspect), image_urls: [st.ref], aspect_ratio: p.aspect, resolution: "1K", num_images: 1 }),
        ]);
      }),
    );
    st.stage = "scenes";
    st.progress = `Making ${scenes.length} scenes…`;
    return running();
  }

  if (st.stage === "scenes") {
    const errors = await Promise.all(st.scenes.map((s, i) => advanceScene(s, i, st.scenes, p.voice)));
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
    st.caption = await submit(FAL_MODELS.captions, {
      video_url: st.joined,
      language: "en",
      font_name: "Montserrat",
      font_weight: "black",
      font_color: "white",
      highlight_color: "yellow",
      stroke_color: "black",
      stroke_width: 3,
      words_per_subtitle: 3,
      enable_animation: true,
      position: p.aspect === "9:16" ? "center" : "bottom",
      ...(p.aspect === "9:16" ? { y_offset: 300 } : {}),
    });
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
