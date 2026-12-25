import "server-only";
import { alert } from "./alert";
import { getProvider } from "./ai";
import { isCaptionStyle } from "./captionStyles";
import { AGES, ASPECTS, CHARACTER_BASES, type VideoRef } from "./ai/prompts";
import { persistOutput } from "./files";
import {
  providerCost,
  CHARACTER_CREDITS, DEFAULT_IMAGE_MODEL, IMAGE_ASPECTS, IMAGE_MODELS, IMAGE_REFS_MAX, imageCredits, pickImageSize, PROMPT_MAX, VIDEO_CHARACTERS_MAX, VIDEO_MODELS, VIDEO_PROMPT_MAX, VIDEO_REFS_MAX,
  clampSeconds, DEFAULT_VIDEO_MODEL, videoCredits, type ToolKey,
} from "./plans";
import { checkPrompt } from "./safety";
import { isOwner, type SessionUser } from "./session";
import { getStore, type Generation } from "./store";

export class GenError extends Error {
  constructor(message: string, public status = 400, public code?: string) {
    super(message);
  }
}

export interface GenRequest {
  tool: ToolKey;
  prompt: string;
  name?: string;
  params: Record<string, unknown>;
}

interface Checked {
  tool: ToolKey;
  prompt: string;
  name: string | null;
  params: Record<string, unknown>;
  credits: number;
  refId: string | null; // the character / image used as reference
  uploadUrl: string | null;
  /** Videos: every character / image from the user's library, and every uploaded image, in the order they're sent. */
  refIds?: string[];
  uploadUrls?: string[];
  /** What the prompt calls each reference (@Name), in order: refIds, then uploads. */
  refNames?: (string | null)[];
}

const ID = /^[\w-]{1,64}$/;

function list(v: unknown, ok: (x: string) => boolean) {
  return [...new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && ok(x)) : [])];
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}

/** Validates a request and works out its price on the server. Never trusts a price from the browser. */
export function checkRequest(body: GenRequest): Checked {
  const tool = body.tool;
  const prompt = String(body.prompt ?? "").trim().slice(0, tool === "video" ? VIDEO_PROMPT_MAX : PROMPT_MAX);
  const p = body.params ?? {};
  const refId = typeof p.refId === "string" && ID.test(p.refId) ? p.refId : null;
  const uploadUrl = typeof p.uploadUrl === "string" && isOwnFileUrl(p.uploadUrl) ? p.uploadUrl : null;
  const fromPhoto = tool === "character" && p.source === "photo";

  if (!prompt && !fromPhoto) throw new GenError("Describe what you want to make.");
  const blocked = checkPrompt(`${prompt} ${body.name ?? ""}`);
  if (blocked) throw new GenError(blocked, 400, "blocked");

  switch (tool) {
    case "character": {
      const name = String(body.name ?? "").trim().slice(0, 40) || "My character";
      const age = pick(p.age, Object.keys(AGES) as (keyof typeof AGES)[], "auto");
      if (fromPhoto) {
        if (!uploadUrl) throw new GenError("Upload a photo with one clear face.");
        if (p.consent !== true) throw new GenError("Confirm you have permission to use this photo.");
        return { tool, prompt, name, params: { source: "photo", age, uploadUrl }, credits: CHARACTER_CREDITS, refId: null, uploadUrl };
      }
      const base = pick(p.base, Object.keys(CHARACTER_BASES) as (keyof typeof CHARACTER_BASES)[], "any");
      return { tool, prompt, name, params: { source: "describe", base, age }, credits: CHARACTER_CREDITS, refId: null, uploadUrl: null };
    }
    case "image": {
      const model = pick(p.model, Object.keys(IMAGE_MODELS) as (keyof typeof IMAGE_MODELS)[], DEFAULT_IMAGE_MODEL);
      const size = pickImageSize(model, p.size);
      const aspect = pick(p.aspect, IMAGE_ASPECTS, "9:16");
      // Older clients send one refId / uploadUrl; newer ones send lists.
      const refIds = list(p.refIds, (x) => ID.test(x));
      if (refId && !refIds.includes(refId)) refIds.unshift(refId);
      const uploadUrls = list(p.uploadUrls, isOwnFileUrl);
      if (uploadUrl && !uploadUrls.includes(uploadUrl)) uploadUrls.push(uploadUrl);
      if (refIds.length + uploadUrls.length > IMAGE_REFS_MAX) {
        throw new GenError(`An image can use up to ${IMAGE_REFS_MAX} characters and images in total.`);
      }
      return {
        tool, prompt, name: null, params: { model, size, aspect, refIds, uploadUrls },
        credits: imageCredits(model, size), refId: null, uploadUrl: null, refIds, uploadUrls,
      };
    }
    case "video": {
      const model = pick(p.model, Object.keys(VIDEO_MODELS) as (keyof typeof VIDEO_MODELS)[], DEFAULT_VIDEO_MODEL);
      const seconds = clampSeconds(model, Number(p.seconds));
      const aspect = pick(p.aspect, ASPECTS, "9:16");
      const refIds = list(p.refIds, (x) => ID.test(x));
      const uploadUrls = list(p.uploadUrls, isOwnFileUrl);
      if (refIds.length + uploadUrls.length > VIDEO_REFS_MAX) {
        throw new GenError(`A video can use up to ${VIDEO_REFS_MAX} characters and images in total.`);
      }
      return {
        tool, prompt, name: null, params: { model, seconds, aspect, refIds, uploadUrls, ...(isCaptionStyle(p.captions) ? { captions: p.captions } : {}) },
        credits: videoCredits(model, seconds), refId: null, uploadUrl: null, refIds, uploadUrls,
        refNames: (Array.isArray(p.refNames) ? p.refNames : []).map((x) => (typeof x === "string" && /^\w{1,40}$/.test(x) ? x : null)),
      };
    }
    default:
      throw new GenError("That tool isn't available.");
  }
}

export function isOwnFileUrl(url: string) {
  if (/^\/api\/files\/[\w.-]+$/.test(url)) return true;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return Boolean(base && url.startsWith(`${base}/storage/v1/object/public/creations/`));
}

/** Charges credits, records the job and submits it. Refunds automatically if the submit fails. */
export async function startGeneration(user: SessionUser, c: Checked): Promise<Generation> {
  const store = getStore();
  let referenceUrl = c.uploadUrl;
  if (c.refId) {
    const ref = await store.getGeneration(user.id, c.refId);
    if (!ref || ref.status !== "succeeded" || ref.output?.kind !== "image") throw new GenError("That character or image isn't ready.");
    referenceUrl = ref.output.url;
  }
  // Videos: every chosen character / image, then every upload. Their names go into the prompt as @Image1, @Image2…
  const referenceUrls: string[] = [];
  const refs: VideoRef[] = [];
  let characters = 0;
  const nameAt = (i: number) => c.refNames?.[i] ?? null;
  for (const id of c.refIds ?? []) {
    const ref = await store.getGeneration(user.id, id);
    if (!ref || ref.status !== "succeeded" || ref.output?.kind !== "image") throw new GenError("One of those characters or images isn't ready.");
    const kind = ref.tool === "character" ? "character" : "image";
    if (c.tool === "video" && kind === "character" && ++characters > VIDEO_CHARACTERS_MAX) throw new GenError(`A video can star up to ${VIDEO_CHARACTERS_MAX} characters.`);
    referenceUrls.push(ref.output.url);
    refs.push({ name: nameAt(refs.length) ?? (kind === "character" ? ref.name : null), kind });
  }
  for (const url of c.uploadUrls ?? []) {
    referenceUrls.push(url);
    refs.push({ name: nameAt(refs.length), kind: "image" });
  }
  if (c.tool === "video") c.params.refs = refs;
  const provider = getProvider();
  const owner = isOwner(user);
  if (provider.name !== "mock") {
    // What this costs us at the provider: kept for the owner's spending view.
    c.params.cost_usd = Math.round(providerCost(c.tool, c.params) * 10000) / 10000;
  }
  const gen = await store.createGeneration({
    user_id: user.id, tool: c.tool, prompt: c.prompt, name: c.name, params: c.params,
    credits: owner ? 0 : c.credits, provider: provider.name,
  });
  if (!owner) {
    const spent = await store.spend(user.id, c.credits, `generation:${c.tool}`, `gen:${gen.id}`);
    if (spent.balance < 0) {
      await store.deleteGeneration(user.id, gen.id);
      throw new GenError("You don't have enough credits for this.", 402, "credits");
    }
    gen.provider_state = { fromMonthly: spent.fromMonthly };
  }
  try {
    const step = await provider.start(gen, { referenceUrl, referenceUrls });
    return await applyStep(user.id, gen, step);
  } catch (e) {
    console.error("generation start", e);
    return await fail(user.id, gen, "The AI service didn't accept the job. Your credits were refunded.");
  }
}

async function fail(userId: string, gen: Generation, error: string): Promise<Generation> {
  await refund(userId, gen);
  return getStore().updateGeneration(gen.id, { status: "failed", error, refunded: gen.credits > 0 });
}

async function applyStep(userId: string, gen: Generation, step: Awaited<ReturnType<ReturnType<typeof getProvider>["start"]>>) {
  const store = getStore();
  if (step.state === "failed") return fail(userId, gen, `${step.error} Your credits were refunded.`);
  // Merge so the refund bookkeeping (fromMonthly) survives the provider's own state updates.
  const provider_state = { ...gen.provider_state, ...(step.provider_state ?? {}) };
  if (step.state === "running") return store.updateGeneration(gen.id, { status: "running", provider_state });
  const output = await persistOutput(gen, step.output);
  return store.updateGeneration(gen.id, { status: "succeeded", output, provider_state });
}

/** Puts credits back in the bucket they were spent from, so failures can't turn expiring credits into lasting ones. */
export async function refund(userId: string, gen: Generation) {
  if (gen.credits <= 0 || gen.refunded) return;
  const store = getStore();
  const fromMonthly = Math.min(gen.credits, Number(gen.provider_state.fromMonthly ?? 0));
  if (fromMonthly > 0) await store.grant(userId, fromMonthly, "monthly", false, "refund", `refund:${gen.id}:m`);
  if (gen.credits - fromMonthly > 0) await store.grant(userId, gen.credits - fromMonthly, "bonus", false, "refund", `refund:${gen.id}:b`);
}

const MAX_RUNTIME_MS = 30 * 60 * 1000;
const LEASE_MS = 240_000; // long enough to download a finished video and draw captions on it

/**
 * Brings a running job up to date. Called when the browser polls for it.
 * Only one request at a time may advance a job (two open tabs must never submit the same paid step twice): the poll first
 * takes a short lease with a write that only succeeds if nobody else changed the job since it was read.
 */
export async function refreshGeneration(userId: string, gen: Generation): Promise<Generation> {
  if (gen.status !== "running" && gen.status !== "queued") return gen;
  // Someone may come back long after leaving: always ask the provider first, so a finished (and paid for) video
  // is delivered instead of being written off as too slow.
  const tooOld = Date.now() - new Date(gen.created_at).getTime() > MAX_RUNTIME_MS;
  const giveUp = (g: Generation) => fail(userId, g, "This took too long and was stopped. Your credits were refunded.");
  if (Number(gen.provider_state.leaseUntil ?? 0) > Date.now()) return gen;
  const store = getStore();
  const leased = await store.updateGenerationIf(gen.id, gen.updated_at, {
    provider_state: { ...gen.provider_state, leaseUntil: Date.now() + LEASE_MS },
  });
  if (!leased) return (await store.getGeneration(userId, gen.id)) ?? gen;
  const { leaseUntil: _lease, ...state } = leased.provider_state;
  void _lease;
  const current = { ...leased, provider_state: state };
  try {
    const step = await getProvider(current.provider).poll(current);
    if (step.state === "running" && tooOld) return await giveUp(current);
    return await applyStep(userId, current, step);
  } catch (e) {
    console.error("generation poll", gen.id, e);
    if (tooOld) return giveUp(current);
    await alert("ai-poll", `Checking a ${gen.tool} job failed: ${String(e).slice(0, 200)}`);
    // Release the lease so the next poll retries.
    return store.updateGeneration(gen.id, { provider_state: state });
  }
}
