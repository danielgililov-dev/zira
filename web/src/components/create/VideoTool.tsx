"use client";

import { useEffect, useState } from "react";
import { ASPECTS, type Aspect } from "@/lib/ai/prompts";
import { api, type Generation } from "@/lib/client";
import {
  DEFAULT_VIDEO_MODEL, VIDEO_CHARACTERS_MAX, VIDEO_MODELS, VIDEO_PROMPT_MAX, VIDEO_REFS_MAX, clampSeconds, videoCredits,
  type VideoModel,
} from "@/lib/plans";
import { Coin, IconFilm } from "../Icons";
import { AgentInline } from "./AgentInline";
import { CreateButton, MultiRefPicker, Panel, PromptBox, ResultPanel, Segmented, ToolHeader, type PickedRef } from "./parts";
import { useGenerate } from "./useGenerate";

const PRESETS = [
  {
    label: "Pizza panic",
    text: "@Nate opens a pizza box, freezes, and his jaw drops. Close-up: \"Who ate my pizza?!\" Cut to his dog licking its lips.",
  },
  {
    label: "Big game",
    text: "@Nate dribbles past three defenders in a packed stadium, slow-motion kick, the ball hits the net, the crowd roars and he slides on his knees.",
  },
  {
    label: "Grandma's secret",
    text: "Grandma whispers \"Don't tell your mum\" and hands @Nate a giant cookie. He takes a bite, eyes go wide, and he starts dancing.",
  },
];

export function VideoTool({ initialRef, initialPrompt }: { initialRef?: string; initialPrompt?: string }) {
  const [prompt, setPrompt] = useState(initialPrompt ?? "");
  const [model, setModel] = useState<VideoModel>(DEFAULT_VIDEO_MODEL);
  const [seconds, setSeconds] = useState(10);
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [refs, setRefs] = useState<PickedRef[]>([]);
  const { gen, busy, error, run } = useGenerate();
  const m = VIDEO_MODELS[model];
  const length = clampSeconds(model, seconds);
  const credits = videoCredits(model, length);

  // Coming from "Make a video" on a character: start with that character picked and @mentioned.
  useEffect(() => {
    if (!initialRef) return;
    api<Generation>(`/api/generations/${initialRef}`)
      .then((g) => {
        if (g.status !== "succeeded" || g.output?.kind !== "image") return;
        const kind = g.tool === "character" ? "character" : "image";
        const name = (kind === "character" && g.name?.replace(/[^\w]/g, "")) || "Image1";
        setRefs([{ refId: g.id, name, thumb: g.output.url, kind }]);
        setPrompt((p) => p || `@${name} `);
      })
      .catch(() => {});
  }, [initialRef]);

  const create = () => {
    const picked = refs.filter((r) => r.refId);
    const uploads = refs.filter((r) => r.uploadUrl);
    run({
      tool: "video",
      prompt,
      params: {
        model, seconds: length, aspect,
        refIds: picked.map((r) => r.refId),
        uploadUrls: uploads.map((r) => r.uploadUrl),
        refNames: [...picked, ...uploads].map((r) => r.name),
      },
    });
  };

  return (
    <div className="space-y-5">
      <ToolHeader icon={<IconFilm className="h-7 w-7" />} title="Video Generator" subtitle="Cartoon scenes with sound, starring your characters." />

      <Panel title="Cast and places" aside={`Up to ${VIDEO_CHARACTERS_MAX} characters, ${VIDEO_REFS_MAX} pictures`}>
        <MultiRefPicker value={refs} onChange={setRefs} max={VIDEO_REFS_MAX} maxCharacters={VIDEO_CHARACTERS_MAX} />
      </Panel>

      <Panel title="What happens?">
        {refs.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {refs.map((r) => (
              <button
                key={r.name}
                onClick={() => setPrompt((p) => `${p}${p && !p.endsWith(" ") ? " " : ""}@${r.name} `.slice(0, VIDEO_PROMPT_MAX))}
                className="chip rounded-full px-3.5 py-1.5 text-sm font-semibold"
              >
                @{r.name}
              </button>
            ))}
          </div>
        )}
        <PromptBox
          value={prompt}
          onChange={setPrompt}
          placeholder='Describe the scene, the action and what they say. Close-up: @Nate shouts "No way!"…'
          presets={PRESETS}
          rows={5}
          max={VIDEO_PROMPT_MAX}
        />
        <p className="mt-2 text-sm text-muted">Tip: put dialogue in quotes. The video comes with voices, lip-sync and sound effects.</p>
        <AgentInline mode="video" onUse={setPrompt} seed={prompt} />
      </Panel>

      <Panel title="AI model" aside="Better models cost more credits">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(Object.keys(VIDEO_MODELS) as VideoModel[]).map((k) => {
            const v = VIDEO_MODELS[k];
            return (
              <button
                key={k}
                onClick={() => setModel(k)}
                className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${model === k ? "border-brand bg-brand/10" : "border-line bg-[#1f1f26] hover:border-white/20"}`}
              >
                <div>
                  <div className="font-semibold">{v.label}</div>
                  <div className="text-xs text-muted">{v.note}</div>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">
                  <Coin className="h-4 w-4" />
                  {videoCredits(k, clampSeconds(k, seconds))}
                </span>
              </button>
            );
          })}
        </div>
      </Panel>

      <Panel title="Length and shape">
        <div className="flex items-center justify-between">
          <span className="font-semibold">{length} seconds</span>
          <span className="text-sm text-muted">{m.min}–{m.max} s</span>
        </div>
        <input
          type="range"
          min={m.min}
          max={m.max}
          value={length}
          onChange={(e) => setSeconds(Number(e.target.value))}
          className="mt-2 w-full accent-[#f2609e]"
          aria-label="Video length in seconds"
        />
        <div className="mt-4">
          <Segmented
            options={ASPECTS.map((a) => ({ value: a, label: a, note: a === "9:16" ? "TikTok, Reels" : a === "1:1" ? "Square" : "YouTube" }))}
            value={aspect}
            onChange={setAspect}
          />
        </div>
      </Panel>

      <ResultPanel gen={gen} busy={busy} error={error} />
      <CreateButton credits={credits} busy={busy} disabled={!prompt.trim()} label="Create video" onClick={create} />
    </div>
  );
}
