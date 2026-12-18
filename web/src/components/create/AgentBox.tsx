"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AgentTurn } from "@/lib/ai/agent";
import { AGENT_CREDITS } from "@/lib/plans";
import { IconArrowUp, IconFilm, IconImage } from "../Icons";
import { useAgent } from "./useAgent";

type Tab = "agent" | "video" | "image";
const PLACEHOLDER: Record<Tab, string> = {
  agent: "Ask for ideas, a better prompt, or tell me what to make",
  video: "Describe a video idea: I'll write the prompt",
  image: "Describe a picture idea: I'll write the prompt",
};

/** The home page's prompt box: Agent / Video / Image tabs, like Tezu's hero. */
export function AgentBox() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("agent");
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<(AgentTurn & { prompt?: string | null })[]>([]);
  const { ask, busy, error } = useAgent();

  const send = async () => {
    const message = text.trim();
    if (!message || busy) return;
    const history = turns.map(({ role, content }) => ({ role, content }));
    setTurns((t) => [...t, { role: "user", content: message }]);
    setText("");
    const r = await ask(message, tab, history);
    if (r) setTurns((t) => [...t, { role: "assistant", content: r.prompt ? `${r.reply}\nPROMPT: ${r.prompt}` : r.reply, prompt: r.prompt }]);
    else setTurns((t) => t.slice(0, -1));
  };

  const use = (target: "video" | "image", prompt: string) => router.push(`/${target}?prompt=${encodeURIComponent(prompt)}`);

  return (
    <div className="w-full max-w-2xl">
      <div className="pill mx-auto flex w-fit rounded-full p-1.5">
        {(["agent", "video", "image"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-6 py-2.5 font-display text-lg font-bold capitalize transition ${tab === t ? "btn-grad" : "text-muted hover:text-white"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {turns.length > 0 && (
        <div className="mt-5 max-h-80 space-y-3 overflow-y-auto text-left">
          {turns.map((t, i) => (
            <div key={i} className={t.role === "user" ? "ml-auto w-fit max-w-[85%] rounded-2xl bg-brand/20 px-4 py-2.5" : "rounded-2xl border border-line bg-panel p-4"}>
              {t.role === "user" ? t.content : (
                <>
                  <p className="text-foreground/90">{t.content.replace(/\nPROMPT:[\s\S]*$/, "")}</p>
                  {t.prompt && (
                    <>
                      <p className="dash-box mt-3 rounded-xl p-3 text-sm">{t.prompt}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button onClick={() => use("video", t.prompt!)} className="btn-grad flex items-center gap-2 rounded-xl px-4 py-2 text-sm"><IconFilm className="h-4 w-4" /> Use for video</button>
                        <button onClick={() => use("image", t.prompt!)} className="flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2 text-sm font-semibold"><IconImage className="h-4 w-4" /> Use for image</button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 rounded-3xl border border-line bg-panel/90 p-4 text-left shadow-2xl backdrop-blur">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 1500))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={2}
          placeholder={PLACEHOLDER[tab]}
          className="w-full resize-none bg-transparent text-lg outline-none"
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="pill rounded-xl px-3 py-2 text-sm text-muted">Prompt helper · {AGENT_CREDITS} credits</span>
          <button onClick={send} disabled={busy || !text.trim()} aria-label="Send" className="btn-grad grid h-11 w-11 place-items-center rounded-xl">
            {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/30 border-t-ink" /> : <IconArrowUp />}
          </button>
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-amber">{error}</p>}
    </div>
  );
}
