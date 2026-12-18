"use client";

import { useState } from "react";
import { VIDEO_QUALITIES, VIDEO_SECONDS, videoCredits, type VideoQuality } from "@/lib/plans";
import { IconFilm } from "../Icons";
import { AgentInline } from "./AgentInline";
import { CreateButton, Panel, PromptBox, RefPicker, ResultPanel, Segmented, ToolHeader } from "./parts";
import { useGenerate } from "./useGenerate";

const PRESETS = [
  { label: "Shocked", text: "The character opens a pizza box, freezes, and their jaw drops in total shock as the camera pushes in" },
  { label: "Dance", text: "The character breaks into a confident little dance, spinning once and pointing at the camera" },
  { label: "Car wash", text: "The character sprays a car with a pressure washer, foam everywhere, then looks at the camera and laughs" },
];

export function VideoTool({ initialRef, initialPrompt }: { initialRef?: string; initialPrompt?: string }) {
  const [prompt, setPrompt] = useState(initialPrompt ?? "");
  const [quality, setQuality] = useState<VideoQuality>("standard");
  const [seconds, setSeconds] = useState<number>(5);
  const [ref, setRef] = useState<{ refId?: string; uploadUrl?: string }>(initialRef ? { refId: initialRef } : {});
  const { gen, busy, error, run } = useGenerate();
  const credits = videoCredits(quality, seconds);

  return (
    <div className="space-y-5">
      <ToolHeader icon={<IconFilm className="h-7 w-7" />} title="Video Generator" subtitle="Bring a character or picture to life." />
      <Panel title="Start from">
        <RefPicker value={ref} onChange={setRef} />
      </Panel>
      <Panel title="What happens?">
        <PromptBox value={prompt} onChange={setPrompt} placeholder="The character turns to the camera, smiles and waves…" presets={PRESETS} rows={4} />
        <AgentInline mode="video" onUse={setPrompt} seed={prompt} />
      </Panel>
      <Panel title="Quality and length">
        <Segmented
          options={(Object.keys(VIDEO_QUALITIES) as VideoQuality[]).map((q) => ({ value: q, label: VIDEO_QUALITIES[q].label, note: VIDEO_QUALITIES[q].note }))}
          value={quality}
          onChange={setQuality}
        />
        <div className="mt-3">
          <Segmented
            options={VIDEO_SECONDS.map((s) => ({ value: s as number, label: `${s} seconds`, note: `${videoCredits(quality, s)} credits` }))}
            value={seconds}
            onChange={setSeconds}
          />
        </div>
      </Panel>
      <ResultPanel gen={gen} busy={busy} error={error} />
      <CreateButton
        credits={credits}
        busy={busy}
        disabled={!prompt.trim() || (!ref.refId && !ref.uploadUrl)}
        label="Create video"
        onClick={() => run({ tool: "video", prompt, params: { quality, seconds, refId: ref.refId ?? null, uploadUrl: ref.uploadUrl ?? null } })}
      />
    </div>
  );
}
