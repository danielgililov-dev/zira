"use client";

import { useState } from "react";
import { VOICES, type Voice } from "@/lib/ai/prompts";
import { STORY_MAX, STORY_MIN, STORY_PROMPT_MAX, STORY_STEP, storyCredits, storyScenes } from "@/lib/plans";
import { IconFilm } from "../Icons";
import { CreateButton, Panel, PromptBox, RefPicker, ResultPanel, Segmented, ToolHeader } from "./parts";
import { useGenerate } from "./useGenerate";

const PRESETS = [
  {
    label: "Day in my life",
    text: "A day in my life as a barista in a cosy city café: opening up at sunrise, my first latte art fail, a regular who orders the weirdest drink, and closing up while it rains outside. Funny and warm.",
  },
  {
    label: "Tips video",
    text: "Three quick tips to wake up earlier without hating it, told straight to camera with a bit of humour, with one scene of me actually getting out of bed at 6am.",
  },
  {
    label: "Storytime",
    text: "Storytime: the time I got locked out of my apartment in my pyjamas and ended up at my neighbour's birthday party. Start with a strong hook and end on a funny twist.",
  },
];

export function StoryTool({ initialRef }: { initialRef?: string }) {
  const [idea, setIdea] = useState("");
  const [voice, setVoice] = useState<Voice>("Aria");
  const [seconds, setSeconds] = useState(30);
  const [aspect, setAspect] = useState<"9:16" | "16:9">("9:16");
  const [captions, setCaptions] = useState(true);
  const [ref, setRef] = useState<{ refId?: string; uploadUrl?: string }>(initialRef ? { refId: initialRef } : {});
  const { gen, busy, error, run } = useGenerate();

  return (
    <div className="space-y-5">
      <ToolHeader
        icon={<IconFilm className="h-7 w-7" />}
        title="Full Video"
        subtitle="One prompt becomes a finished video: scenes, a natural voice, lip-sync and captions."
      />
      <Panel title="Who's the star?">
        <RefPicker value={ref} onChange={setRef} />
        <p className="mt-2 text-sm text-muted">Pick a character you made, or upload a picture. They appear in every scene.</p>
      </Panel>
      <Panel title="What's the video about?">
        <PromptBox
          value={idea}
          onChange={setIdea}
          placeholder="Describe the video, or write the exact words your character should say…"
          presets={PRESETS}
          max={STORY_PROMPT_MAX}
          rows={5}
        />
      </Panel>
      <Panel title="Length" aside={`${storyScenes(seconds)} scenes`}>
        <div className="flex items-center gap-4">
          <input
            type="range"
            min={STORY_MIN}
            max={STORY_MAX}
            step={STORY_STEP}
            value={seconds}
            onChange={(e) => setSeconds(Number(e.target.value))}
            className="w-full"
            aria-label="Video length in seconds"
          />
          <span className="w-16 shrink-0 text-right font-display text-2xl font-extrabold">{seconds}s</span>
        </div>
        <p className="mt-2 text-sm text-muted">About {seconds} seconds; the final length follows how long the lines take to say.</p>
      </Panel>
      <Panel title="Shape">
        <Segmented
          options={[
            { value: "9:16" as const, label: "Vertical 9:16", note: "TikTok, Reels, Shorts" },
            { value: "16:9" as const, label: "Wide 16:9", note: "YouTube" },
          ]}
          value={aspect}
          onChange={setAspect}
        />
      </Panel>
      <Panel title="Voice">
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
          {(Object.keys(VOICES) as Voice[]).map((v) => (
            <button
              key={v}
              onClick={() => setVoice(v)}
              className={`rounded-2xl border px-4 py-3 text-left transition ${voice === v ? "border-brand bg-brand/10" : "border-line bg-[#1f1f26] hover:border-white/20"}`}
            >
              <div className="font-semibold">{v}</div>
              <div className="text-xs text-muted">{VOICES[v]}</div>
            </button>
          ))}
        </div>
      </Panel>
      <Panel>
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span>
            <span className="block font-display text-xl font-extrabold">Captions</span>
            <span className="text-sm text-muted">Bold word-by-word captions, burned into the video. Included in the price.</span>
          </span>
          <input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} className="h-6 w-6 accent-[#8b8cf8]" />
        </label>
      </Panel>
      <ResultPanel gen={gen} busy={busy} error={error} />
      <CreateButton
        credits={storyCredits(seconds)}
        busy={busy}
        disabled={!idea.trim() || (!ref.refId && !ref.uploadUrl)}
        label="Create full video"
        onClick={() =>
          run({ tool: "story", prompt: idea, params: { seconds, voice, aspect, captions, refId: ref.refId ?? null, uploadUrl: ref.uploadUrl ?? null } })
        }
      />
    </div>
  );
}
