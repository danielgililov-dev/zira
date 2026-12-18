"use client";

import { useState } from "react";
import { AGENT_CREDITS } from "@/lib/plans";
import { IconSparkle } from "../Icons";
import { useAgent } from "./useAgent";

/** "Improve my prompt" helper under a tool's prompt box. */
export function AgentInline({ mode, seed, onUse }: { mode: "image" | "video"; seed: string; onUse: (p: string) => void }) {
  const { ask, busy, error } = useAgent();
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const improve = async () => {
    const r = await ask(seed.trim() || (mode === "video" ? "Give me a fun video idea for my character" : "Give me a fun picture idea for my character"), mode);
    if (r?.prompt) setSuggestion(r.prompt);
  };
  return (
    <div className="mt-3">
      <button onClick={improve} disabled={busy} className="flex items-center gap-2 rounded-xl border border-brand/40 bg-brand/10 px-4 py-2.5 text-sm font-semibold transition hover:border-pink/60 disabled:opacity-60">
        <IconSparkle className="h-4 w-4" />
        {busy ? "Thinking…" : seed.trim() ? "Improve my prompt" : "Give me an idea"}
        <span className="text-muted">· {AGENT_CREDITS} credits</span>
      </button>
      {error && <p className="mt-2 text-sm text-amber">{error}</p>}
      {suggestion && (
        <div className="dash-box mt-3 rounded-2xl p-4">
          <p className="text-foreground/90">{suggestion}</p>
          <button
            onClick={() => {
              onUse(suggestion);
              setSuggestion(null);
            }}
            className="btn-grad mt-3 rounded-xl px-4 py-2 text-sm"
          >
            Use this prompt
          </button>
        </div>
      )}
    </div>
  );
}
