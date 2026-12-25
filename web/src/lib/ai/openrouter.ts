import "server-only";
import { IMAGE_MODELS, VIDEO_MODELS, type ImageModel, type ImageSize, type VideoModel } from "../plans";
import { characterSheetPrompt, imagePrompt, photoCharacterPrompt, videoPrompt, type Age, type CharacterBase, type VideoRef } from "./prompts";
import { publicUrl } from "./refs";
import type { Provider, StepResult } from "./types";

/**
 * OpenRouter: every paid AI creation (characters, images and videos) since 24 Dec 2026. PAID: used only when
 * ZIRA_AI_LIVE=1 and OPENROUTER_API_KEY are set.
 *
 * From OpenRouter's docs (Dec 2026), "Authorization: Bearer <key>":
 *  - Images: POST {origin}/api/v1/images answers with the finished picture (response_format "url" gives a signed link
 *    for 24 hours, which persistOutput copies into our storage straight away).
 *  - Videos: POST {origin}/api/v1/videos, then GET the returned polling_url until "completed"; the file is in `urls`.
 */
const ORIGIN = process.env.OPENROUTER_ORIGIN || "https://openrouter.ai"; // changeable for tests

/** The image model behind each of Zira's choices. Character sheets use Nano Banana Pro. */
export const OPENROUTER_IMAGE: Record<ImageModel, string> = {
  nb2: "google/gemini-3.1-flash-image",
  nbpro: "google/gemini-3-pro-image",
  seedream: "bytedance-seed/seedream-4.5",
};
const CHARACTER_MODEL = OPENROUTER_IMAGE.nbpro;

export const OPENROUTER_MODELS: Record<VideoModel, { id: string; resolution: string }> = {
  seedance: { id: "bytedance/seedance-2.5", resolution: "720p" },
  flash720: { id: "bytedance/seedance-2.6-flash", resolution: "720p" }, // since 25 Dec 2026 (2.6 Flash has no 480p)
  flash480: { id: "bytedance/seedance-2.5-flash", resolution: "480p" },
};

function key() {
  const k = process.env.OPENROUTER_API_KEY;
  if (!k) throw new Error("OPENROUTER_API_KEY is not set");
  return k;
}

/** OpenRouter's errors come back as JSON or text: keep a short, readable version. */
async function why(r: Response) {
  const t = await r.text();
  try {
    const j = JSON.parse(t) as { error?: { message?: string } | string };
    const m = typeof j.error === "string" ? j.error : j.error?.message;
    if (m) return m.slice(0, 300);
  } catch {}
  return t.slice(0, 300);
}

/** One picture, start to finish (characters and images). */
async function makeImage(body: Record<string, unknown>): Promise<StepResult> {
  const r = await fetch(`${ORIGIN}/api/v1/images`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, n: 1, response_format: "url" }),
    signal: AbortSignal.timeout(240_000),
    redirect: "error",
  });
  if (!r.ok) throw new Error(`OpenRouter image ${r.status}: ${await why(r)}`);
  const j = (await r.json()) as { data?: { url?: string; b64_json?: string; media_type?: string }[]; usage?: { cost?: number } };
  const img = j.data?.[0];
  const url = img?.url ?? (img?.b64_json ? `data:${img.media_type ?? "image/png"};base64,${img.b64_json}` : null);
  if (!url) return { state: "failed", error: "The model returned no picture." };
  return { state: "done", output: { url, kind: "image" }, provider_state: { model: body.model, cost_usd: j.usage?.cost } };
}

const refsOf = (urls: string[]) => urls.map((url) => ({ type: "image_url", image_url: { url } }));

export const openrouterProvider: Provider = {
  name: "openrouter",
  async start(gen, { referenceUrl, referenceUrls = [] }): Promise<StepResult> {
    const p = gen.params as Record<string, unknown>;
    switch (gen.tool) {
      case "character": {
        if (p.source === "photo") {
          if (!referenceUrl) return { state: "failed", error: "A photo is required." };
          return makeImage({
            model: CHARACTER_MODEL, prompt: photoCharacterPrompt(gen.prompt, p.age as Age),
            input_references: refsOf([await publicUrl(referenceUrl)]), aspect_ratio: "16:9", resolution: "1K",
          });
        }
        return makeImage({
          model: CHARACTER_MODEL, prompt: characterSheetPrompt(gen.prompt, p.base as CharacterBase, (p.age as Age) ?? "auto"),
          aspect_ratio: "16:9", resolution: "1K",
        });
      }
      case "image": {
        const m = (p.model as ImageModel) in IMAGE_MODELS ? (p.model as ImageModel) : "nb2";
        // Old jobs had one reference (referenceUrl); new ones send a list.
        const urls = await Promise.all((referenceUrls.length ? referenceUrls : referenceUrl ? [referenceUrl] : []).map(publicUrl));
        return makeImage({
          model: OPENROUTER_IMAGE[m], prompt: imagePrompt(gen.prompt, urls.length > 0),
          aspect_ratio: p.aspect, resolution: (p.size as ImageSize) ?? "1K",
          ...(urls.length ? { input_references: refsOf(urls) } : {}),
        });
      }
      case "video":
        return startVideo(gen, referenceUrls);
      default:
        return { state: "failed", error: `OpenRouter can't run ${gen.tool}` };
    }
  },
  async poll(gen): Promise<StepResult> {
    const st = gen.provider_state as { poll?: string; lastPoll?: number };
    if (!st.poll || !(st.poll.startsWith(`${ORIGIN}/api/v1/videos/`) || /^https:\/\/([a-z]+\.)?openrouter\.ai\/api\/v1\/videos\//.test(st.poll))) {
      return { state: "failed", error: "This job was made by a tool that's been retired." };
    }
    if (st.lastPoll && Date.now() - st.lastPoll < 3000) return { state: "running", provider_state: st };
    const r = await fetch(st.poll, { headers: { Authorization: `Bearer ${key()}` }, signal: AbortSignal.timeout(15_000), redirect: "error" });
    if (!r.ok) throw new Error(`OpenRouter status ${r.status}`);
    const j = (await r.json()) as { status?: string; urls?: string[]; error?: string; usage?: { cost?: number } };
    if (j.status === "pending" || j.status === "in_progress") return { state: "running", provider_state: { ...st, lastPoll: Date.now() } };
    if (j.status !== "completed") {
      console.error("openrouter video", gen.id, j.status, j.error);
      return { state: "failed", error: "The video couldn't be made." };
    }
    const url = j.urls?.[0];
    if (!url) return { state: "failed", error: "The model returned no file." };
    return { state: "done", output: { url, kind: "video" }, provider_state: { ...st, cost_usd: j.usage?.cost } };
  },
};

async function startVideo(gen: Parameters<Provider["start"]>[0], referenceUrls: string[]): Promise<StepResult> {
  const p = gen.params as Record<string, unknown>;
  const target = OPENROUTER_MODELS[p.model as VideoModel];
  if (!VIDEO_MODELS[p.model as VideoModel] || !target) return { state: "failed", error: "This video model is no longer available." };
  const urls = await Promise.all(referenceUrls.map(publicUrl));
  const body = {
    model: target.id,
    prompt: videoPrompt(gen.prompt, (p.refs as VideoRef[] | undefined) ?? []),
    duration: Number(p.seconds),
    resolution: target.resolution,
    aspect_ratio: p.aspect,
    generate_audio: true, // every video has voices and sound
    ...(urls.length ? { input_references: refsOf(urls) } : {}),
    // Only the options for the provider the job lands on are forwarded: "seed" or "byteplus" for Seedance.
    provider: { options: { seed: { watermark: false }, byteplus: { watermark: false } } },
  };
  const r = await fetch(`${ORIGIN}/api/v1/videos`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
    redirect: "error",
  });
  if (!r.ok) throw new Error(`OpenRouter video ${r.status}: ${await why(r)}`);
  const job = (await r.json()) as { id?: string; polling_url?: string };
  if (!job.id || !job.polling_url) throw new Error("OpenRouter returned no video job");
  return { state: "running", provider_state: { step: "main", model: target.id, job: job.id, poll: job.polling_url } };
}
