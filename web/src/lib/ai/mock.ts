import type { Generation } from "../store";
import type { Provider, StepResult } from "./types";

/**
 * Free stand-in for the real AI: finishes a few seconds after start with placeholder media, so every screen,
 * the credit flow and refunds can be built and tested without paying for a single generation.
 */
const DELAY_MS: Record<string, number> = { character: 4000, image: 3000, video: 6000, talking: 6000, story: 12000, agent: 0 };

function output(gen: Generation) {
  const label = encodeURIComponent((gen.name || gen.prompt || gen.tool).slice(0, 40));
  if (gen.tool === "video" || gen.tool === "talking" || gen.tool === "story") {
    return { kind: "video" as const, url: `/mock/sample.mp4?g=${gen.id}` };
  }
  return { kind: "image" as const, url: `/api/mock/image?seed=${gen.id}&tool=${gen.tool}&label=${label}&aspect=${encodeURIComponent(String(gen.params.aspect ?? ""))}` };
}

export const mockProvider: Provider = {
  name: "mock",
  async start(gen) {
    if (/\bmockfail\b/i.test(gen.prompt)) return { state: "failed", error: "Mock failure (the prompt contained 'mockfail')." };
    return { state: "running", provider_state: { readyAt: Date.now() + (DELAY_MS[gen.tool] ?? 3000) } };
  },
  async poll(gen): Promise<StepResult> {
    const readyAt = Number(gen.provider_state.readyAt ?? 0);
    if (Date.now() < readyAt) return { state: "running", provider_state: gen.provider_state };
    return { state: "done", output: output(gen) };
  },
};
