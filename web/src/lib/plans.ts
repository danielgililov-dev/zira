/**
 * Zira's plans and what every tool costs in credits. Shared by the server and the browser.
 *
 * How credit prices are set (see scripts/check-margins.mjs, which fails if a price is too low):
 *   The cheapest a credit is ever sold for is on Plus: $59 / 1,200 credits. After Stripe's fee (2.9% + 30¢)
 *   that is about $0.0475 per credit. For a 70% margin, one credit may cost us at most 30% of that:
 *   MAX_COST_PER_CREDIT ≈ $0.0142. Every tool's price = ceil(provider cost / MAX_COST_PER_CREDIT).
 *   Prices assume every subscriber spends every credit, so real margins are higher.
 */

export type PlanKey = "lite" | "starter" | "plus";

export interface Plan {
  key: PlanKey;
  name: string;
  monthly: number; // USD per month
  credits: number; // credits granted each billing month
  recommended?: boolean;
  blurb: string;
}

export const PLANS: Plan[] = [
  { key: "lite", name: "Lite", monthly: 9, credits: 120, blurb: "Try characters and short videos." },
  { key: "starter", name: "Starter", monthly: 19, credits: 270, blurb: "For a few videos every week." },
  {
    key: "plus",
    name: "Plus",
    monthly: 59,
    credits: 1200,
    recommended: true,
    blurb: "For posting characters and videos every day.",
  },
];

export const PLAN_BY_KEY: Record<PlanKey, Plan> = Object.fromEntries(PLANS.map((p) => [p.key, p])) as Record<PlanKey, Plan>;

/** Credits every new account starts with. Like Tezu, a plan is still needed before anything is generated. */
export const SIGNUP_CREDITS = 20;

export const STRIPE_PCT = 0.029;
export const STRIPE_FIXED = 0.3;
export const TARGET_MARGIN = 0.7;

export function netPerCredit(p: Plan) {
  return (p.monthly * (1 - STRIPE_PCT) - STRIPE_FIXED) / p.credits;
}
/** The most one credit may cost us in AI fees on the worst-priced plan, for TARGET_MARGIN. */
export const MAX_COST_PER_CREDIT = Math.min(...PLANS.map(netPerCredit)) * (1 - TARGET_MARGIN);

export function creditsFor(costUsd: number) {
  return Math.max(1, Math.ceil(costUsd / MAX_COST_PER_CREDIT));
}

// ------------------------------------------------------------------ tools and their options

/** "talking" and "story" are retired tools: kept so older creations still show up. */
export type ToolKey = "character" | "image" | "video" | "talking" | "story" | "agent";

/**
 * Provider costs in USD, checked 21 December 2026 on fal's model pages (fal.ai/models/<id>/api) and Anthropic's
 * pricing page. Re-check before going live; they change. Each option's credit price is derived from these.
 */
export const COSTS = {
  characterSheet: 0.15, // Nano Banana Pro (and its edit endpoint, for "from a photo"): $0.15/image at 1K (4K is double: never requested)
  image: 0.085, // Nano Banana 2: $0.08/image at 1K, + buffer for reference edits (high thinking +$0.002)
  agentMessage: 0.04, // Claude Opus 5.5 ($4 in / $20 out per million tokens): worst case, max_tokens 1200 + capped history
} as const;

/**
 * Video models, cheapest first. Every one makes the whole clip in one call: several shots, sound (effects, voices
 * with lip-sync) and your characters from their reference sheets. Prices are fal's per-second rates with sound on
 * (Seedance costs the same with or without it).
 */
export const VIDEO_MODELS = {
  kling: {
    label: "Kling O3", note: "Cheapest · 3–15 s · sound", perSec: 0.112, min: 3, max: 15,
    resolution: null, // Kling O3 Standard has one resolution
  },
  flash480: {
    label: "Seedance 2.5 Flash", note: "Fast drafts · 480p · 4–30 s", perSec: 0.1345, min: 4, max: 30, resolution: "480p",
  },
  flash720: {
    label: "Seedance 2.5 Flash HD", note: "Fast · 720p · 4–30 s", perSec: 0.3024, min: 4, max: 30, resolution: "720p",
  },
  seedance: {
    label: "Seedance 2.5", note: "Best quality · 720p · 4–30 s", perSec: 0.473, min: 4, max: 30, resolution: "720p",
  },
} as const;
export type VideoModel = keyof typeof VIDEO_MODELS;
export const DEFAULT_VIDEO_MODEL: VideoModel = "flash480";
/** Characters and images a video can use, in total (Kling O3 takes at most 4 references). */
export const VIDEO_REFS_MAX = 4;
export const VIDEO_CHARACTERS_MAX = 3;
export const VIDEO_PROMPT_MAX = 2000;

export function videoCredits(model: VideoModel, seconds: number) {
  return creditsFor(VIDEO_MODELS[model].perSec * seconds);
}
export function clampSeconds(model: VideoModel, seconds: number) {
  const m = VIDEO_MODELS[model];
  return Math.min(m.max, Math.max(m.min, Math.round(Number.isFinite(seconds) ? seconds : 10)));
}

export const CHARACTER_CREDITS = creditsFor(COSTS.characterSheet);
export const IMAGE_CREDITS = creditsFor(COSTS.image);
export const AGENT_CREDITS = creditsFor(COSTS.agentMessage);

/** A "project": one character + one 10-second video on the default model. */
export const PROJECT_CREDITS = CHARACTER_CREDITS + videoCredits(DEFAULT_VIDEO_MODEL, 10);

export const PROMPT_MAX = 500;
