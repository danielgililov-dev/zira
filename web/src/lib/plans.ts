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
  { key: "starter", name: "Starter", monthly: 19, credits: 350, blurb: "For a few videos every week." },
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

export const STRIPE_PCT = 0.029;
export const STRIPE_FIXED = 0.3;
export const TARGET_MARGIN = 0.7;

/**
 * One-time credit packs, for subscribers who run out before the month ends. Each costs a bit more per credit than the
 * plans (so a plan or an upgrade stays the better deal) and lasts 12 months from the latest purchase.
 */
export const CREDIT_PACKS = [
  { key: "s", credits: 300, price: 19 },
  { key: "m", credits: 650, price: 39, best: true },
  { key: "l", credits: 1400, price: 79 },
] as const;
export type PackKey = (typeof CREDIT_PACKS)[number]["key"];
export const PACK_BY_KEY = Object.fromEntries(CREDIT_PACKS.map((p) => [p.key, p])) as Record<PackKey, (typeof CREDIT_PACKS)[number]>;
export const PACK_MONTHS = 12;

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
  agentMessage: 0.06, // Claude Opus 5.6 ($4 in / $20 out per million tokens): worst case, max_tokens 2500 + capped history
} as const;

/**
 * Image models. Costs are per image at each size, plus a small buffer (reference edits, high thinking).
 * Nano Banana 2: $0.08 at 1K, 2K is 1.5×, 4K is 2×. Nano Banana Pro: $0.15 at 1K/2K, 4K is 2×. Seedream 4.5: $0.04 any size
 * (it only makes 2K and up).
 */
export const IMAGE_SIZES = ["1K", "2K", "4K"] as const;
export type ImageSize = (typeof IMAGE_SIZES)[number];
export const IMAGE_SIZE_NOTES: Record<ImageSize, string> = { "1K": "For video", "2K": "Sharper", "4K": "Print" };

export const IMAGE_MODELS = {
  nb2: {
    label: "Nano Banana 2", note: "Fast, sharp, keeps characters consistent", badge: "Recommended",
    sizes: { "1K": 0.085, "2K": 0.125, "4K": 0.165 } as Partial<Record<ImageSize, number>>,
  },
  nbpro: {
    label: "Nano Banana Pro", note: "Most detail and the best text", badge: "Best quality",
    sizes: { "1K": 0.155, "2K": 0.155, "4K": 0.305 } as Partial<Record<ImageSize, number>>,
  },
  seedream: {
    label: "Seedream 4.5", note: "Cheapest · bright, detailed scenes", badge: null,
    sizes: { "2K": 0.045, "4K": 0.045 } as Partial<Record<ImageSize, number>>,
  },
} as const;
export type ImageModel = keyof typeof IMAGE_MODELS;
export const DEFAULT_IMAGE_MODEL: ImageModel = "nb2";
export const IMAGE_ASPECTS = ["9:16", "4:5", "1:1", "16:9"] as const;
export type ImageAspect = (typeof IMAGE_ASPECTS)[number];
export const IMAGE_REFS_MAX = 4;

export function imageSizes(model: ImageModel) {
  return IMAGE_SIZES.filter((s) => IMAGE_MODELS[model].sizes[s] !== undefined);
}
/** The size to use: the one asked for if the model makes it, else the model's smallest. */
export function pickImageSize(model: ImageModel, size: unknown): ImageSize {
  const ok = imageSizes(model);
  return ok.includes(size as ImageSize) ? (size as ImageSize) : ok[0];
}
export function imageCost(model: ImageModel, size: ImageSize) {
  return IMAGE_MODELS[model].sizes[pickImageSize(model, size)] as number;
}
export function imageCredits(model: ImageModel, size: ImageSize) {
  return creditsFor(imageCost(model, size));
}

/**
 * Video models, cheapest first. Every one makes the whole clip in one call: several shots, sound (effects, voices
 * with lip-sync) and your characters from their reference sheets. Prices are per second with sound on (every video
 * has sound): Kling at fal's rates, Seedance at OpenRouter's (since 24 Dec 2026; fal's are in FAL_SEEDANCE_PER_SEC).
 */
export const VIDEO_MODELS = {
  kling: {
    label: "Kling O3", note: "Great value · 3–15 s · sound", perSec: 0.112, min: 3, max: 15,
    resolution: null, // Kling O3 Standard has one resolution
  },
  klingPro: {
    label: "Kling O3 Pro", note: "Sharper motion · 3–15 s", perSec: 0.14, min: 3, max: 15, resolution: null,
  },
  flash480: {
    label: "Seedance 2.5 Flash", note: "Cheapest · 480p · 4–30 s", perSec: 0.0673, min: 4, max: 30, resolution: "480p",
  },
  flash720: {
    label: "Seedance 2.5 Flash HD", note: "Fast · 720p · 4–30 s", perSec: 0.1512, min: 4, max: 30, resolution: "720p",
  },
  seedance: {
    label: "Seedance 2.5", note: "Best quality · 720p · 4–30 s", perSec: 0.231, min: 4, max: 30, resolution: "720p",
  },
} as const;
export type VideoModel = keyof typeof VIDEO_MODELS;
export const DEFAULT_VIDEO_MODEL: VideoModel = "flash480";

/** How the video tool shows the models: a family in the model menu, its quality options in Settings. */
export const VIDEO_FAMILIES = [
  {
    key: "flash", label: "Seedance 2.5 Flash", note: "Fast and cheap · 4–30 s", badge: "Recommended",
    qualities: [{ label: "480p", model: "flash480" }, { label: "720p", model: "flash720" }],
  },
  {
    key: "seedance", label: "Seedance 2.5", note: "Best acting and detail · 4–30 s", badge: "Best quality",
    qualities: [{ label: "720p", model: "seedance" }],
  },
  {
    key: "kling", label: "Kling O3", note: "Lowest price · 3–15 s", badge: null,
    qualities: [{ label: "Standard", model: "kling" }, { label: "Pro", model: "klingPro" }],
  },
] as const satisfies readonly { key: string; label: string; note: string; badge: string | null; qualities: readonly { label: string; model: VideoModel }[] }[];
export type VideoFamily = (typeof VIDEO_FAMILIES)[number]["key"];
export function familyOf(model: VideoModel) {
  return VIDEO_FAMILIES.find((f) => f.qualities.some((q) => q.model === model)) ?? VIDEO_FAMILIES[0];
}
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
/** The cheapest way to make an image on the recommended model (1K). */
export const IMAGE_CREDITS = imageCredits(DEFAULT_IMAGE_MODEL, "1K");
export const AGENT_CREDITS = creditsFor(COSTS.agentMessage);

/** A "project": one character + one 10-second video on the default model. */
export const PROJECT_CREDITS = CHARACTER_CREDITS + videoCredits(DEFAULT_VIDEO_MODEL, 10);

export const PROMPT_MAX = 500;

/**
 * BytePlus's Seedance prices per second (from its published per-token examples, December 2026; Flash 480p is an
 * estimate). Recorded per job for the owner's spending view. Credits still use the fal prices above until BytePlus
 * is confirmed with a test video; then lower VIDEO_MODELS[...].perSec to these and re-run the margin check.
 */
export const BYTEPLUS_PER_SEC: Partial<Record<VideoModel, number>> = { seedance: 0.231, flash720: 0.152, flash480: 0.07 };
/** fal's Seedance prices: what a video costs when OpenRouter refuses it and the safety net makes it on fal. */
export const FAL_SEEDANCE_PER_SEC: Partial<Record<VideoModel, number>> = { seedance: 0.473, flash720: 0.3024, flash480: 0.1345 };
/** OpenRouter (Dec 2026 list price, audio included): the same as BytePlus. */
export const OPENROUTER_PER_SEC: Partial<Record<VideoModel, number>> = { seedance: 0.231, flash720: 0.1512, flash480: 0.0673 };

/** What one creation costs us at the AI provider, in USD (saved on each job). */
export function providerCost(tool: ToolKey, params: Record<string, unknown>, provider = "fal"): number {
  switch (tool) {
    case "character":
      return COSTS.characterSheet;
    case "image":
      return imageCost(params.model as ImageModel, params.size as ImageSize);
    case "video": {
      const model = params.model as VideoModel;
      const perSec = (provider === "byteplus" && BYTEPLUS_PER_SEC[model]) || (provider === "openrouter" && OPENROUTER_PER_SEC[model]) || (provider === "fal" && FAL_SEEDANCE_PER_SEC[model]) || VIDEO_MODELS[model].perSec;
      return perSec * Number(params.seconds);
    }
    case "agent":
      return COSTS.agentMessage;
    default:
      return 0;
  }
}
