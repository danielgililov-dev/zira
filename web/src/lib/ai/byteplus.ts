import "server-only";
import { VIDEO_MODELS, type VideoModel } from "../plans";
import { publicUrl } from "./fal";
import { videoPrompt, type VideoRef } from "./prompts";
import type { Provider, StepResult } from "./types";

/**
 * BytePlus ModelArk (ByteDance's own cloud): Seedance videos at about half fal's price. PAID: used only when
 * ZIRA_AI_LIVE=1 and BYTEPLUS_API_KEY are set, and only for the Seedance models; everything else stays on fal.
 *
 * API from BytePlus's official Python SDK (byteplus-python-sdk-v2, byteplussdkarkruntime): POST/GET
 * {base}/contents/generations/tasks[/{id}], "Authorization: Bearer <key>". Model ids from BytePlus's Seedance 2.5
 * tutorial; check them in the ModelArk console (and activate each model there) before going live. Both can be
 * changed without a code change: BYTEPLUS_MODEL_SEEDANCE, BYTEPLUS_MODEL_SEEDANCE_FLASH, BYTEPLUS_BASE_URL.
 */
const BASE = process.env.BYTEPLUS_BASE_URL || "https://ark.ap-southeast.bytepluses.com/api/v3";

export const BYTEPLUS_MODELS: Partial<Record<VideoModel, string>> = {
  seedance: process.env.BYTEPLUS_MODEL_SEEDANCE || "dreamina-seedance-2-5-260628",
  flash720: process.env.BYTEPLUS_MODEL_SEEDANCE_FLASH || "dreamina-seedance-2-5-flash-261115",
  flash480: process.env.BYTEPLUS_MODEL_SEEDANCE_FLASH || "dreamina-seedance-2-5-flash-261115",
};

/** Is this video model sent to BytePlus? */
export function onBytePlus(model: unknown): boolean {
  return Boolean(process.env.BYTEPLUS_API_KEY) && typeof model === "string" && model in BYTEPLUS_MODELS;
}

function key() {
  const k = process.env.BYTEPLUS_API_KEY;
  if (!k) throw new Error("BYTEPLUS_API_KEY is not set");
  return k;
}

interface Task {
  id: string;
  status: string; // queued, running, succeeded, failed, cancelled (and expired)
  content?: { video_url?: string };
  error?: { code?: string; message?: string } | null;
}

export const byteplusProvider: Provider = {
  name: "byteplus",
  async start(gen, { referenceUrls = [] }): Promise<StepResult> {
    if (gen.tool !== "video") return { state: "failed", error: `BytePlus can't run ${gen.tool}` };
    const p = gen.params as Record<string, unknown>;
    const m = VIDEO_MODELS[p.model as VideoModel];
    const model = BYTEPLUS_MODELS[p.model as VideoModel];
    if (!m || !model) return { state: "failed", error: "Unknown video model." };
    const urls = await Promise.all(referenceUrls.map(publicUrl));
    const body = {
      model,
      content: [
        { type: "text", text: videoPrompt(gen.prompt, (p.refs as VideoRef[] | undefined) ?? []) },
        ...urls.map((url) => ({ type: "image_url", image_url: { url }, role: "reference_image" })),
      ],
      resolution: m.resolution ?? "720p",
      ratio: p.aspect,
      duration: Number(p.seconds),
      generate_audio: true, // every video has voices and sound
      watermark: false,
    };
    const r = await fetch(`${BASE}/contents/generations/tasks`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) throw new Error(`BytePlus submit ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const { id } = (await r.json()) as { id?: string };
    if (!id) throw new Error("BytePlus returned no task id");
    return { state: "running", provider_state: { step: "main", model, task: id } };
  },
  async poll(gen): Promise<StepResult> {
    const st = gen.provider_state as { task?: string; lastPoll?: number };
    if (!st.task) return { state: "failed", error: "This job has no BytePlus task." };
    if (st.lastPoll && Date.now() - st.lastPoll < 3000) return { state: "running", provider_state: st };
    const r = await fetch(`${BASE}/contents/generations/tasks/${encodeURIComponent(st.task)}`, {
      headers: { Authorization: `Bearer ${key()}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) throw new Error(`BytePlus status ${r.status}`);
    const t = (await r.json()) as Task;
    if (t.status === "queued" || t.status === "running") return { state: "running", provider_state: { ...st, lastPoll: Date.now() } };
    if (t.status !== "succeeded") return { state: "failed", error: t.error?.message || `BytePlus status ${t.status}` };
    const url = t.content?.video_url;
    if (!url) return { state: "failed", error: "The model returned no file." };
    return { state: "done", output: { url, kind: "video" } };
  },
};
