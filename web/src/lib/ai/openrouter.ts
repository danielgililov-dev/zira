import "server-only";
import { VIDEO_MODELS, type VideoModel } from "../plans";
import { falProvider, publicUrl } from "./fal";
import { videoPrompt, type VideoRef } from "./prompts";
import type { Provider, StepResult } from "./types";

/**
 * OpenRouter: Seedance videos at ByteDance's own list price, about half of fal's. PAID: used only when ZIRA_AI_LIVE=1
 * and OPENROUTER_API_KEY are set, and only for the Seedance models; everything else stays on fal.
 *
 * API from OpenRouter's video docs: POST {origin}/api/v1/videos, then GET the returned polling_url until "completed";
 * the finished file is in `urls` (signed, no key needed). "Authorization: Bearer <key>".
 *
 * Safety net: if OpenRouter refuses a job (for example its check thinks a reference picture shows a real person) or
 * the job fails, the same video is made on fal instead, so the customer still gets it.
 */
const ORIGIN = process.env.OPENROUTER_ORIGIN || "https://openrouter.ai"; // changeable for tests

export const OPENROUTER_MODELS: Partial<Record<VideoModel, { id: string; resolution: string }>> = {
  seedance: { id: "bytedance/seedance-2.5", resolution: "720p" },
  flash720: { id: "bytedance/seedance-2.5-flash", resolution: "720p" },
  flash480: { id: "bytedance/seedance-2.5-flash", resolution: "480p" },
};

/** Is this video model sent to OpenRouter? */
export function onOpenRouter(model: unknown): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY) && typeof model === "string" && model in OPENROUTER_MODELS;
}

function key() {
  const k = process.env.OPENROUTER_API_KEY;
  if (!k) throw new Error("OPENROUTER_API_KEY is not set");
  return k;
}

interface Job {
  id?: string;
  polling_url?: string;
  status?: string; // pending, in_progress, completed, failed, cancelled, expired
  urls?: string[];
  error?: string;
  usage?: { cost?: number };
}

/** Make the video on fal instead, remembering that we did. */
async function onFal(gen: Parameters<Provider["start"]>[0], refs: string[], why: string): Promise<StepResult> {
  console.warn("openrouter → fal", gen.id, why.slice(0, 300));
  const r = await falProvider.start(gen, { referenceUrl: refs[0] ?? null, referenceUrls: refs });
  return r.state === "running" ? { state: "running", provider_state: { ...r.provider_state, via: "fal" } } : r;
}

export const openrouterProvider: Provider = {
  name: "openrouter",
  async start(gen, { referenceUrls = [] }): Promise<StepResult> {
    if (gen.tool !== "video") return { state: "failed", error: `OpenRouter can't run ${gen.tool}` };
    const p = gen.params as Record<string, unknown>;
    const m = VIDEO_MODELS[p.model as VideoModel];
    const target = OPENROUTER_MODELS[p.model as VideoModel];
    if (!m || !target) return { state: "failed", error: "Unknown video model." };
    const urls = await Promise.all(referenceUrls.map(publicUrl));
    const body = {
      model: target.id,
      prompt: videoPrompt(gen.prompt, (p.refs as VideoRef[] | undefined) ?? []),
      duration: Number(p.seconds),
      resolution: target.resolution,
      aspect_ratio: p.aspect,
      generate_audio: true, // every video has voices and sound
      ...(urls.length ? { input_references: urls.map((url) => ({ type: "image_url", image_url: { url } })) } : {}),
      // Only the options for the provider the job lands on are forwarded: "seed" or "byteplus" for Seedance.
      provider: { options: { seed: { watermark: false }, byteplus: { watermark: false } } },
    };
    let r: Response;
    try {
      r = await fetch(`${ORIGIN}/api/v1/videos`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
        redirect: "error",
      });
    } catch (e) {
      return onFal(gen, referenceUrls, `submit: ${e}`);
    }
    if (!r.ok) return onFal(gen, referenceUrls, `submit ${r.status}: ${await r.text()}`);
    const job = (await r.json()) as Job;
    if (!job.id || !job.polling_url) return onFal(gen, referenceUrls, "no job id");
    return { state: "running", provider_state: { step: "main", model: target.id, job: job.id, poll: job.polling_url, refs: referenceUrls } };
  },
  async poll(gen): Promise<StepResult> {
    const st = gen.provider_state as { via?: string; job?: string; poll?: string; refs?: string[]; lastPoll?: number };
    if (st.via === "fal") {
      const r = await falProvider.poll(gen);
      return r.state === "running" ? { state: "running", provider_state: { ...r.provider_state, via: "fal" } } : r;
    }
    if (!st.poll || !(st.poll.startsWith(`${ORIGIN}/api/v1/videos/`) || /^https:\/\/([a-z]+\.)?openrouter\.ai\/api\/v1\/videos\//.test(st.poll))) {
      return { state: "failed", error: "This job has no OpenRouter task." };
    }
    if (st.lastPoll && Date.now() - st.lastPoll < 3000) return { state: "running", provider_state: st };
    const r = await fetch(st.poll, { headers: { Authorization: `Bearer ${key()}` }, signal: AbortSignal.timeout(15_000), redirect: "error" });
    if (!r.ok) throw new Error(`OpenRouter status ${r.status}`);
    const j = (await r.json()) as Job;
    if (j.status === "pending" || j.status === "in_progress") return { state: "running", provider_state: { ...st, lastPoll: Date.now() } };
    if (j.status !== "completed") return onFal(gen, st.refs ?? [], `job ${j.status}: ${j.error ?? ""}`);
    const url = j.urls?.[0];
    if (!url) return { state: "failed", error: "The model returned no file." };
    return { state: "done", output: { url, kind: "video" }, provider_state: { ...st, cost_usd: j.usage?.cost } };
  },
};
