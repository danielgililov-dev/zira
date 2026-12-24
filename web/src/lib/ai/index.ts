import "server-only";
import { mockProvider } from "./mock";
import { openrouterProvider } from "./openrouter";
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
  return paidAiAllowed() && Boolean(process.env.OPENROUTER_API_KEY);
}

/**
 * The provider for a running job (by the name it was saved with), or for a new one: OpenRouter for everything, or the
 * free mock when paid AI is off. Jobs left running on a retired service (fal, BytePlus) fail and are refunded.
 */
export function getProvider(name?: string): Provider {
  if (name === "mock") return mockProvider;
  if (name === "openrouter") return openrouterProvider;
  if (!paidAiAllowed()) return mockProvider;
  return aiLive() ? openrouterProvider : mockProvider;
}
