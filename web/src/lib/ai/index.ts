import "server-only";
import { byteplusProvider, onBytePlus } from "./byteplus";
import { falProvider } from "./fal";
import { mockProvider } from "./mock";
import { onOpenRouter, openrouterProvider } from "./openrouter";
import type { Provider } from "./types";

/**
 * A public build with no sign-in (ZIRA_ALLOW_NO_AUTH=1, e.g. a Vercel preview) shares one account with every visitor,
 * so it never spends real money, whatever else is set.
 */
export function paidAiAllowed() {
  return process.env.ZIRA_AI_LIVE === "1" && !(process.env.NODE_ENV === "production" && process.env.ZIRA_ALLOW_NO_AUTH === "1");
}

/** Paid AI runs only when BOTH are set: ZIRA_AI_LIVE=1 (your approval) and the provider key. Otherwise: free mock. */
export function aiLive() {
  return paidAiAllowed() && Boolean(process.env.FAL_KEY);
}

/**
 * The provider for a running job (by the name it was saved with), or for a new one: Seedance videos go to BytePlus
 * or OpenRouter when their key is set, everything else to fal; the free mock when paid AI is off.
 */
export function getProvider(name?: string, job?: { tool: string; model?: unknown }): Provider {
  if (name === "mock") return mockProvider;
  if (name === "fal") return falProvider;
  if (name === "byteplus") return byteplusProvider;
  if (name === "openrouter") return openrouterProvider;
  if (!paidAiAllowed()) return mockProvider;
  if (job?.tool === "video" && onOpenRouter(job.model)) return openrouterProvider;
  if (job?.tool === "video" && onBytePlus(job.model)) return byteplusProvider;
  return aiLive() ? falProvider : mockProvider;
}
