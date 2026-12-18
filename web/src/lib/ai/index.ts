import "server-only";
import { falProvider } from "./fal";
import { mockProvider } from "./mock";
import type { Provider } from "./types";

/** Paid AI runs only when BOTH are set: ZIRA_AI_LIVE=1 (your approval) and the provider key. Otherwise: free mock. */
export function aiLive() {
  return process.env.ZIRA_AI_LIVE === "1" && Boolean(process.env.FAL_KEY);
}

export function getProvider(name?: string): Provider {
  if (name === "mock") return mockProvider;
  if (name === "fal") return falProvider;
  return aiLive() ? falProvider : mockProvider;
}
