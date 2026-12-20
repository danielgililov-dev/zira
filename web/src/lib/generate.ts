import "server-only";
import { alert } from "./alert";
import { getProvider } from "./ai";
import { ASPECTS, CHARACTER_BASES, CHARACTER_STYLES, VOICES } from "./ai/prompts";
import { persistOutput } from "./files";
import {
  CHARS_PER_SEC, CHARACTER_CREDITS, IMAGE_CREDITS, PROMPT_MAX, STORY_MAX, STORY_MIN, STORY_PROMPT_MAX, STORY_STEP, STORY_VOICE_MAX,
  TALK_SECONDS, VIDEO_QUALITIES, VIDEO_SECONDS, storyCredits, storyScenes, talkingCredits, videoCredits, type ToolKey,
} from "./plans";
import { CAPTION_KEYS } from "./captions";
import { checkPrompt } from "./safety";
import { clipSecondsFor, userScript } from "./story-script";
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
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}

/** Validates a request and works out its price on the server. Never trusts a price from the browser. */
export function checkRequest(body: GenRequest): Checked {
  const tool = body.tool;
  const prompt = String(body.prompt ?? "").trim().slice(0, tool === "story" ? STORY_PROMPT_MAX : PROMPT_MAX);
  const p = body.params ?? {};
  const refId = typeof p.refId === "string" && /^[\w-]{1,64}$/.test(p.refId) ? p.refId : null;
  const uploadUrl = typeof p.uploadUrl === "string" && isOwnFileUrl(p.uploadUrl) ? p.uploadUrl : null;

  if (!prompt) throw new GenError(tool === "talking" ? "Write what your character should say." : "Describe what you want to make.");
  const blocked = checkPrompt(`${prompt} ${body.name ?? ""} ${typeof p.voiceDesc === "string" ? p.voiceDesc : ""}`);
  if (blocked) throw new GenError(blocked, 400, "blocked");

  switch (tool) {
    case "character": {
      const name = String(body.name ?? "").trim().slice(0, 40) || "My character";
      const base = pick(p.base, Object.keys(CHARACTER_BASES) as (keyof typeof CHARACTER_BASES)[], "any");
      const style = pick(p.style, Object.keys(CHARACTER_STYLES) as (keyof typeof CHARACTER_STYLES)[], "cartoon3d");
      return { tool, prompt, name, params: { base, style }, credits: CHARACTER_CREDITS, refId: null, uploadUrl: null };
    }
    case "image": {
      const aspect = pick(p.aspect, ASPECTS, "9:16");
      return { tool, prompt, name: null, params: { aspect, refId }, credits: IMAGE_CREDITS, refId, uploadUrl: null };
    }
    case "video": {
      const quality = pick(p.quality, Object.keys(VIDEO_QUALITIES) as (keyof typeof VIDEO_QUALITIES)[], "standard");
      const seconds = (VIDEO_SECONDS as readonly number[]).includes(Number(p.seconds)) ? Number(p.seconds) : 5;
      if (!refId && !uploadUrl) throw new GenError("Pick a character or image to animate, or upload one.");
      return { tool, prompt, name: null, params: { quality, seconds, refId, uploadUrl }, credits: videoCredits(quality, seconds), refId, uploadUrl };
    }
    case "talking": {
      const seconds = (TALK_SECONDS as readonly number[]).includes(Number(p.seconds)) ? Number(p.seconds) : 10;
      const voice = pick(p.voice, Object.keys(VOICES) as (keyof typeof VOICES)[], "Aria");
      if (prompt.length > seconds * CHARS_PER_SEC) {
        throw new GenError(`That script is too long for ${seconds} seconds (max ${seconds * CHARS_PER_SEC} characters). Pick a longer video or shorten it.`);
      }
      if (!refId && !uploadUrl) throw new GenError("Pick a character or image to make talk, or upload one.");
      return { tool, prompt, name: null, params: { seconds, voice, refId, uploadUrl }, credits: talkingCredits(seconds), refId, uploadUrl };
    }
    case "story": {
      const raw = Math.round(Number(p.seconds) / STORY_STEP) * STORY_STEP;
      const seconds = Number.isFinite(raw) ? Math.min(STORY_MAX, Math.max(STORY_MIN, raw)) : 30;
      // How the main character sounds, in the user's words; empty lets the planner choose a voice that fits them.
      const voiceDesc = String(p.voiceDesc ?? "").replace(/\s+/g, " ").trim().slice(0, STORY_VOICE_MAX);
      const aspect = pick(p.aspect, ["9:16", "16:9"] as const, "9:16");
      const captionKey = pick(p.captionStyle, CAPTION_KEYS, p.captions === false ? "none" : "pop");
      const captions = captionKey !== "none";
      const captionStyle = captions ? captionKey : null;
      if (!refId && !uploadUrl) throw new GenError("Pick the character who stars in it, or upload a picture.");
      const script = userScript(prompt);
      const maxScenes = storyScenes(seconds);
      if (script.length > maxScenes) {
        throw new GenError(`Your script has ${script.length} scenes; a ${seconds}-second video fits up to ${maxScenes}. Pick a longer video or merge some lines.`);
      }
      const tooLong = script.findIndex((l) => clipSecondsFor(l.line) > 6 && l.line.split(/\s+/).length > 24);
      if (tooLong >= 0) throw new GenError(`Line ${tooLong + 1} is too long for one shot (about 24 words max). Split it into two lines.`);
      // Each spoken line plays in a clip of 4, 6 or 8 s; together they must fit the video.
      const spokenSec = script.reduce((n, l) => n + clipSecondsFor(l.line) - 0.8, 0);
      if (spokenSec > seconds) {
        throw new GenError(`Your lines take longer to say than ${seconds} seconds. Pick a longer video or shorten them.`);
      }
      return {
        tool, prompt, name: null, params: { seconds, scenes: storyScenes(seconds), voiceDesc, aspect, captions, captionStyle, refId, uploadUrl },
        credits: storyCredits(seconds), refId, uploadUrl,
      };
    }
    default:
      throw new GenError("Unknown tool.");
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
    // A full video is filmed in the look of its character (3D animated, anime, comic or live-action).
    if (c.tool === "story") {
      c.params.look = typeof ref.params.style === "string" ? ref.params.style : "upload";
      if (ref.name) c.params.character = ref.name;
      if (ref.tool === "character" && ref.prompt) c.params.characterDesc = ref.prompt.slice(0, 400);
    }
  }
  const provider = getProvider();
  const owner = isOwner(user);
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
    const step = await provider.start(gen, { referenceUrl });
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
const STORY_MAX_RUNTIME_MS = 60 * 60 * 1000;
const LEASE_MS = 90_000;

/**
 * Brings a running job up to date. Called when the browser polls for it.
 * Only one request at a time may advance a job (two open tabs must never submit the same paid step twice): the poll first
 * takes a short lease with a write that only succeeds if nobody else changed the job since it was read.
 */
export async function refreshGeneration(userId: string, gen: Generation): Promise<Generation> {
  if (gen.status !== "running" && gen.status !== "queued") return gen;
  const limit = gen.tool === "story" ? STORY_MAX_RUNTIME_MS : MAX_RUNTIME_MS;
  if (Date.now() - new Date(gen.created_at).getTime() > limit) {
    return fail(userId, gen, "This took too long and was stopped. Your credits were refunded.");
  }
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
    return await applyStep(userId, current, step);
  } catch (e) {
    console.error("generation poll", gen.id, e);
    await alert("ai-poll", `Checking a ${gen.tool} job failed: ${String(e).slice(0, 200)}`);
    // Release the lease so the next poll retries.
    return store.updateGeneration(gen.id, { provider_state: state });
  }
}
