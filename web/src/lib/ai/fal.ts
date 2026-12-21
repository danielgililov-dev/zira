import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "../datadir";
import { IMAGE_MODELS, VIDEO_MODELS, type ImageModel, type ImageSize, type VideoModel } from "../plans";
import { characterSheetPrompt, imagePrompt, photoCharacterPrompt, videoPrompt, type CharacterBase, type Age, type VideoRef } from "./prompts";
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
  characterFromPhoto: process.env.FAL_MODEL_CHARACTER_PHOTO || "fal-ai/nano-banana-pro/edit",
  image: process.env.FAL_MODEL_IMAGE || "fal-ai/nano-banana-2",
  imageWithRef: process.env.FAL_MODEL_IMAGE_EDIT || "fal-ai/nano-banana-2/edit",
} as const;

/** Each image model: the endpoint without references, and the one that edits / uses them. */
export const FAL_IMAGE: Record<ImageModel, { text: string; refs: string }> = {
  nb2: { text: FAL_MODELS.image, refs: FAL_MODELS.imageWithRef },
  nbpro: { text: "fal-ai/nano-banana-pro", refs: "fal-ai/nano-banana-pro/edit" },
  seedream: { text: "fal-ai/bytedance/seedream/v4.5/text-to-image", refs: "fal-ai/bytedance/seedream/v4.5/edit" },
};

/** Seedream takes pixel sizes (each side 1920–4096, or 2560×1440 to 4096×4096 pixels in total). */
const SEEDREAM_SIZES: Record<string, Record<string, { width: number; height: number }>> = {
  "2K": { "9:16": { width: 1440, height: 2560 }, "4:5": { width: 1728, height: 2160 }, "1:1": { width: 2048, height: 2048 }, "16:9": { width: 2560, height: 1440 } },
  "4K": { "9:16": { width: 2304, height: 4096 }, "4:5": { width: 3264, height: 4080 }, "1:1": { width: 4096, height: 4096 }, "16:9": { width: 4096, height: 2304 } },
};

/** Each video model: the endpoint with references (characters / images) and the one without. */
export const FAL_VIDEO: Record<VideoModel, { refs: string; text: string }> = {
  kling: { refs: "fal-ai/kling-video/o3/standard/reference-to-video", text: "fal-ai/kling-video/o3/standard/text-to-video" },
  klingPro: { refs: "fal-ai/kling-video/o3/pro/reference-to-video", text: "fal-ai/kling-video/o3/pro/text-to-video" },
  flash480: { refs: "bytedance/seedance-2.5/flash/reference-to-video", text: "bytedance/seedance-2.5/flash/text-to-video" },
  flash720: { refs: "bytedance/seedance-2.5/flash/reference-to-video", text: "bytedance/seedance-2.5/flash/text-to-video" },
  seedance: { refs: "bytedance/seedance-2.5/reference-to-video", text: "bytedance/seedance-2.5/text-to-video" },
};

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

  async start(gen, { referenceUrl, referenceUrls = [] }): Promise<StepResult> {
    const p = gen.params as Record<string, unknown>;
    const ref = referenceUrl ? await publicUrl(referenceUrl) : null;
    let model: string;
    let input: Record<string, unknown>;
    switch (gen.tool) {
      case "character":
        if (p.source === "photo") {
          if (!ref) return { state: "failed", error: "A photo is required." };
          model = FAL_MODELS.characterFromPhoto;
          input = { prompt: photoCharacterPrompt(gen.prompt, p.age as Age), image_urls: [ref], aspect_ratio: "16:9", resolution: "1K", num_images: 1 };
        } else {
          model = FAL_MODELS.character;
          input = { prompt: characterSheetPrompt(gen.prompt, p.base as CharacterBase, (p.age as Age) ?? "auto"), aspect_ratio: "16:9", resolution: "1K", num_images: 1 };
        }
        break;
      case "image": {
        const key = (p.model as ImageModel) in IMAGE_MODELS ? (p.model as ImageModel) : "nb2";
        const size = (p.size as ImageSize) ?? "1K";
        // Old jobs had one reference (referenceUrl); new ones send a list.
        const urls = await Promise.all((referenceUrls.length ? referenceUrls : ref ? [referenceUrl!] : []).map(publicUrl));
        model = urls.length ? FAL_IMAGE[key].refs : FAL_IMAGE[key].text;
        const shape = key === "seedream"
          ? { image_size: SEEDREAM_SIZES[size]?.[String(p.aspect)] ?? SEEDREAM_SIZES["2K"]["9:16"] }
          : { aspect_ratio: p.aspect, resolution: size };
        input = { prompt: imagePrompt(gen.prompt, urls.length > 0), ...shape, num_images: 1, ...(urls.length ? { image_urls: urls } : {}) };
        break;
      }
      case "video": {
        const key = p.model as VideoModel;
        const m = VIDEO_MODELS[key];
        if (!m) return { state: "failed", error: "Unknown video model." };
        const urls = await Promise.all(referenceUrls.map(publicUrl));
        model = urls.length ? FAL_VIDEO[key].refs : FAL_VIDEO[key].text;
        input = {
          prompt: videoPrompt(gen.prompt, (p.refs as VideoRef[] | undefined) ?? []),
          duration: String(p.seconds),
          aspect_ratio: p.aspect,
          generate_audio: true, // every video has voices and sound
          ...(m.resolution ? { resolution: m.resolution } : {}),
          ...(urls.length ? { image_urls: urls } : {}),
        };
        break;
      }
      default:
        return { state: "failed", error: `fal can't run ${gen.tool}` };
    }
    const job = await submit(model, input);
    return { state: "running", provider_state: { step: "main", model, job } };
  },

  async poll(gen): Promise<StepResult> {
    const st = gen.provider_state as { model: string; job?: Submitted; lastPoll?: number };
    if (!st.job) return { state: "failed", error: "This job was made by a tool that's been retired." };
    if (st.lastPoll && Date.now() - st.lastPoll < 3000) return { state: "running", provider_state: st };
    const c = await check(st.job);
    if ("failed" in c) return { state: "failed", error: c.failed };
    if (!c.done) return { state: "running", provider_state: { ...st, lastPoll: Date.now() } };
    const isVideo = gen.tool === "video";
    const url = firstUrl(c.result, isVideo ? "video" : "images");
    if (!url) return { state: "failed", error: "The model returned no file." };
    return { state: "done", output: { url, kind: isVideo ? "video" : "image" } };
  },
};
