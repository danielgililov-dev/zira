import type { GenOutput, Generation } from "../store";

export type StepResult =
  | { state: "running"; provider_state: Record<string, unknown> }
  | { state: "done"; output: GenOutput; provider_state?: Record<string, unknown> }
  | { state: "failed"; error: string };

export interface Provider {
  name: string;
  /** Submit the job. Must not wait for it to finish. */
  start(gen: Generation, ctx: { referenceUrl: string | null; referenceUrls?: string[] }): Promise<StepResult>;
  /** Check a running job; may advance multi-step jobs. */
  poll(gen: Generation): Promise<StepResult>;
}
