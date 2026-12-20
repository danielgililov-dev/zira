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

export type ToolKey = "character" | "image" | "video" | "talking" | "story" | "agent";

/**
 * Provider costs in USD, checked 18 December 2026 against fal's model pages / README (via search; fal.ai itself
 * couldn't be opened from the build machine) and Anthropic's pricing page. Re-check before going live; they change.
 * Each option's credit price is derived from these.
 */
export const COSTS = {
  characterSheet: 0.15, // Nano Banana Pro: $0.15/image at 1K-2K (4K is double: never requested)
  image: 0.085, // Nano Banana 2: $0.08/image at 1K, + buffer for reference edits (high thinking +$0.002)
  videoStandardPerSec: 0.07, // Kling 2.5 Turbo Pro image-to-video: $0.07/s ($0.35 for 5 s)
  videoPremiumPerSec: 0.2419, // Seedance 2.0 Fast image-to-video: $0.2419/s at 720p
  talkingPerSec: 0.0562, // Kling AI Avatar v2 Standard: $0.0562/s, billed on the audio length
  ttsPerSec: 0.002, // ElevenLabs Multilingual v2 on fal: $0.10 per 1,000 characters; at ≤12 chars/s that is ≤ $0.0012/s
  // Full video ("story"), checked on fal's model pages 18 December 2026:
  sceneImage: 0.08, // Nano Banana 2 edit at 1K: one first frame per shot, with the character as reference
  // One 4 s clip per shot, 720p. Silent shots: Veo 3.1 Lite with sound effects, $0.05/s = $0.20. Spoken shots: Veo 3.1
  // Lite without sound ($0.03/s = $0.12) + Kling LipSync to the line ($0.014/s, billed from 5 s = $0.07) + the line read in
  // the character's designed voice (~$0.01) = $0.20. Failed requests aren't billed; trims and joins are fal's free ffmpeg tools.
  shotClip: 0.2,
  // Voices: each speaking character's voice designed once (Qwen3-TTS voice design, $0.09 per 1,000 characters of a
  // ~240-character sample, plus the speaker embedding at $0.0008/min), up to 6 characters, retried once: under $0.06.
  // Each line is then read with it ($0.09 per 1,000 characters), which the per-shot allowance below already covers.
  storyVoices: 0.06,
  // Background score: CassetteAI at $0.02 per minute, plus fal's ffmpeg tools to level and mix it (fractions of a cent).
  storyMusic: 0.05,
  storyPlan: 0.05, // fal any-llm with Claude Sonnet 4.5 ($3 in / $15 out per million tokens): one screenplay, ~2k tokens each way
  captionsPerMin: 0.03, // fal auto-subtitle: $0.03 per minute (counted per started minute here); joining clips is free
  agentMessage: 0.04, // Claude Opus 5.5 ($4 in / $20 out per million tokens): worst case, max_tokens 1200 + capped history
} as const;

export const VIDEO_QUALITIES = {
  standard: { label: "Standard", note: "Kling 2.5 Turbo · fast", perSec: COSTS.videoStandardPerSec },
  premium: { label: "Premium", note: "Seedance 2.0 · 720p, best motion", perSec: COSTS.videoPremiumPerSec },
} as const;
export type VideoQuality = keyof typeof VIDEO_QUALITIES;
export const VIDEO_SECONDS = [5, 10] as const;

export const TALK_SECONDS = [10, 20, 30] as const;
/**
 * Speech usually runs 14-16 characters per second. The lip-sync model bills by audio length, so scripts are capped at a
 * slower 12 per second: even a slow voice stays inside the seconds that were paid for.
 */
export const CHARS_PER_SEC = 12;

export function videoCredits(quality: VideoQuality, seconds: number) {
  return creditsFor(VIDEO_QUALITIES[quality].perSec * seconds);
}
export function talkingCredits(seconds: number) {
  return creditsFor((COSTS.talkingPerSec + COSTS.ttsPerSec) * seconds);
}
/** Full video: length choices, and how many shots (about 3.5 s each, like an animated short) make it up. */
export const STORY_MIN = 15;
export const STORY_MAX = 90;
export const STORY_STEP = 5;
export const STORY_PROMPT_MAX = 1500;
export const STORY_VOICE_MAX = 200;
export function storyScenes(seconds: number) {
  return Math.ceil(seconds / 3.5);
}
/** Every planned shot: a first frame and a 4 s clip with sound (the plan never spends more clip seconds than that). */
export function storyCost(seconds: number) {
  return (
    storyScenes(seconds) * (COSTS.sceneImage + COSTS.shotClip) * 1.05 +
    COSTS.storyMusic +
    COSTS.storyVoices +
    COSTS.storyPlan +
    COSTS.captionsPerMin * Math.ceil(seconds / 60)
  );
}
export function storyCredits(seconds: number) {
  return creditsFor(storyCost(seconds));
}

export const CHARACTER_CREDITS = creditsFor(COSTS.characterSheet);
export const IMAGE_CREDITS = creditsFor(COSTS.image);
export const AGENT_CREDITS = creditsFor(COSTS.agentMessage);

/** A "project" as Tezu counts it: one character + one 5-second standard video. */
export const PROJECT_CREDITS = CHARACTER_CREDITS + videoCredits("standard", 5);

export const PROMPT_MAX = 500;
