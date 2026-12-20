import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "../datadir";
import { characterSheetPrompt, imagePrompt, videoPrompt, type CharacterBase, type CharacterStyle } from "./prompts";
import { startStory, pollStory } from "./story";
import type { Provider, StepResult } from "./types";

/**
 * fal.ai queue API (https://queue.fal.run). PAID: only used when ZIRA_AI_LIVE=1 and FAL_KEY is set.
 *
 * Model ids and input fields were checked against each model's OpenAPI schema on fal.ai in December 2026
 * (fal.ai/api/openapi/queue/openapi.json?endpoint_id=<model>). Any id can be overridden with an env var
 * (FAL_MODEL_CHARACTER, FAL_MODEL_IMAGE, ...) without a code change.
 */
export const FAL_MODELS = {
  character: process.env.FAL_MODEL_CHARACTER || "fal-ai/nano-banana-pro",
  image: process.env.FAL_MODEL_IMAGE || "fal-ai/nano-banana-2",
  imageWithRef: process.env.FAL_MODEL_IMAGE_EDIT || "fal-ai/nano-banana-2/edit",
  videoStandard: process.env.FAL_MODEL_VIDEO_STANDARD || "fal-ai/kling-video/v2.5-turbo/pro/image-to-video",
  videoPremium: process.env.FAL_MODEL_VIDEO_PREMIUM || "bytedance/seedance-2.0/fast/image-to-video",
  tts: process.env.FAL_MODEL_TTS || "fal-ai/elevenlabs/tts/multilingual-v2",
  avatar: process.env.FAL_MODEL_AVATAR || "fal-ai/kling-video/ai-avatar/v2/standard",
  // Full video ("story")
  storyPlanner: "fal-ai/any-llm",
  storyPlannerModel: process.env.FAL_STORY_LLM || "anthropic/claude-sonnet-4.5",
  sceneClip: process.env.FAL_MODEL_SCENE_CLIP || "fal-ai/minimax/hailuo-2.3-fast/standard/image-to-video",
  // Full video shots: Veo 3.1 Lite makes each clip with its own sound (dialogue with lip-sync, sound effects).
  shotClip: process.env.FAL_MODEL_SHOT_CLIP || "fal-ai/veo3.1/lite/image-to-video",
  trimVideo: "fal-ai/workflow-utilities/trim-video",
  music: process.env.FAL_MODEL_MUSIC || "cassetteai/music-generator", // $0.02 per minute of music
  loudness: "fal-ai/ffmpeg-api/loudnorm",
  compose: "fal-ai/ffmpeg-api/compose",
  // Full video lines: Kling LipSync re-animates a silent Veo shot's mouth to the line read in the character's voice.
  // Full video voices: a voice designed from a description, fixed as a speaker embedding, then every line read with it.
  voiceDesign: process.env.FAL_MODEL_VOICE_DESIGN || "fal-ai/qwen-3-tts/voice-design/1.7b",
  voiceClone: process.env.FAL_MODEL_VOICE_CLONE || "fal-ai/qwen-3-tts/clone-voice/1.7b",
  designedVoice: process.env.FAL_MODEL_DESIGNED_VOICE || "fal-ai/qwen-3-tts/text-to-speech/1.7b",
  lipsync: process.env.FAL_MODEL_LIPSYNC || "fal-ai/kling-video/lipsync/audio-to-video",
  muxAudio: "fal-ai/ffmpeg-api/merge-audio-video",
  joinVideos: "fal-ai/ffmpeg-api/merge-videos",
  captions: "fal-ai/workflow-utilities/auto-subtitle",
} as const;

const QUEUE = "https://queue.fal.run";

function key() {
  const k = process.env.FAL_KEY;
  if (!k) throw new Error("FAL_KEY is not set");
  return k;
}

/** fal must be able to fetch the reference image: local dev files are sent inline as data URIs. */
export async function publicUrl(url: string): Promise<string> {
  const m = /^\/api\/files\/([\w.-]+)$/.exec(url);
  if (!m) return url;
  const file = path.join(DATA_DIR, "uploads", m[1]);
  const buf = await fs.readFile(file);
  const type = m[1].endsWith(".png") ? "image/png" : m[1].endsWith(".webp") ? "image/webp" : "image/jpeg";
  return `data:${type};base64,${buf.toString("base64")}`;
}

export interface Submitted {
  request_id: string;
  status_url: string;
  response_url: string;
}

export async function submit(model: string, input: Record<string, unknown>): Promise<Submitted> {
  const r = await fetch(`${QUEUE}/${model}`, {
    method: "POST",
    headers: { Authorization: `Key ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`fal ${model} submit ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return (await r.json()) as Submitted;
}

export type QueueCheck = { done: false } | { done: true; result: Record<string, unknown> } | { failed: string };

export async function check(job: Submitted): Promise<QueueCheck> {
  const s = await fetch(job.status_url, { headers: { Authorization: `Key ${key()}` }, signal: AbortSignal.timeout(15_000) });
  if (!s.ok) throw new Error(`fal status ${s.status}`);
  const st = (await s.json()) as { status: string; error?: string };
  if (st.status === "IN_QUEUE" || st.status === "IN_PROGRESS") return { done: false };
  if (st.status !== "COMPLETED") return { failed: st.error || `fal status ${st.status}` };
  const r = await fetch(job.response_url, { headers: { Authorization: `Key ${key()}` }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) return { failed: `fal result ${r.status}: ${(await r.text()).slice(0, 300)}` };
  return { done: true, result: (await r.json()) as Record<string, unknown> };
}

export function firstUrl(result: Record<string, unknown>, field: "images" | "video" | "audio" | "audio_file"): string | null {
  const v = result[field] as { url?: string } | { url?: string }[] | undefined;
  if (Array.isArray(v)) return v[0]?.url ?? null;
  return v?.url ?? null;
}

export const falProvider: Provider = {
  name: "fal",

  async start(gen, { referenceUrl }): Promise<StepResult> {
    const p = gen.params as Record<string, string | number>;
    const ref = referenceUrl ? await publicUrl(referenceUrl) : null;
    let model: string;
    let input: Record<string, unknown>;
    let step = "main";
    switch (gen.tool) {
      case "character":
        model = FAL_MODELS.character;
        input = {
          prompt: characterSheetPrompt(gen.prompt, p.base as CharacterBase, p.style as CharacterStyle),
          aspect_ratio: "16:9",
          resolution: "1K", // pinned: 4K costs double
          num_images: 1,
        };
        break;
      case "image":
        model = ref ? FAL_MODELS.imageWithRef : FAL_MODELS.image;
        input = { prompt: imagePrompt(gen.prompt, Boolean(ref)), aspect_ratio: p.aspect, resolution: "1K", num_images: 1, ...(ref ? { image_urls: [ref] } : {}) };
        break;
      case "video":
        if (!ref) return { state: "failed", error: "A start image is required." };
        model = p.quality === "premium" ? FAL_MODELS.videoPremium : FAL_MODELS.videoStandard;
        input = { prompt: videoPrompt(gen.prompt), image_url: ref, duration: String(p.seconds), ...(p.quality === "premium" ? { resolution: "720p" } : {}) };
        break;
      case "talking":
        if (!ref) return { state: "failed", error: "A face image is required." };
        model = FAL_MODELS.tts;
        input = { text: gen.prompt, voice: p.voice };
        step = "tts";
        break;
      case "story":
        if (!ref) return { state: "failed", error: "A character or image is required." };
        return startStory(gen, ref);
      default:
        return { state: "failed", error: `fal can't run ${gen.tool}` };
    }
    const job = await submit(model, input);
    return { state: "running", provider_state: { step, model, job, ref } };
  },

  async poll(gen): Promise<StepResult> {
    if (gen.tool === "story") return pollStory(gen);
    const st = gen.provider_state as { step: string; model: string; job: Submitted; ref: string | null; lastPoll?: number };
    if (st.lastPoll && Date.now() - st.lastPoll < 3000) return { state: "running", provider_state: st };
    const c = await check(st.job);
    if ("failed" in c) return { state: "failed", error: c.failed };
    if (!c.done) return { state: "running", provider_state: { ...st, lastPoll: Date.now() } };

    if (st.step === "tts") {
      // Step 2 of a talking video: the voice is ready, now lip-sync the face to it.
      const audio = firstUrl(c.result, "audio");
      if (!audio) return { state: "failed", error: "The voice step returned no audio." };
      const job = await submit(FAL_MODELS.avatar, { image_url: st.ref, audio_url: audio, prompt: "natural talking, subtle head movement" });
      return { state: "running", provider_state: { step: "avatar", model: FAL_MODELS.avatar, job, ref: st.ref, audio } };
    }
    const isVideo = gen.tool === "video" || gen.tool === "talking";
    const url = firstUrl(c.result, isVideo ? "video" : "images");
    if (!url) return { state: "failed", error: "The model returned no file." };
    return { state: "done", output: { url, kind: isVideo ? "video" : "image" } };
  },
};
