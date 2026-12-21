"use client";

import Link from "next/link";
import { useState } from "react";
import { ASPECTS, type Aspect } from "@/lib/ai/prompts";
import { IMAGE_CREDITS } from "@/lib/plans";
import { IconFilm, IconImage } from "../Icons";
import { AgentInline } from "./AgentInline";
import { CreateButton, Panel, PromptBox, RefPicker, ResultPanel, Segmented, ToolHeader } from "./parts";
import { useGenerate } from "./useGenerate";

const PRESETS = [
  { label: "Birthday", text: "My character blowing out candles on a huge birthday cake at a surprise party, friends cheering, warm string lights" },
  { label: "Supercar", text: "My character leaning on a glossy red supercar in a sunny Miami street, palm trees, golden hour" },
  { label: "Studio", text: "My character recording a podcast in a cosy studio, neon sign on the wall, big microphone, laughing" },
];

export function ImageTool({ initialRef, initialPrompt }: { initialRef?: string; initialPrompt?: string }) {
  const [prompt, setPrompt] = useState(initialPrompt ?? "");
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [ref, setRef] = useState<{ refId?: string; uploadUrl?: string }>(initialRef ? { refId: initialRef } : {});
  const { gen, busy, error, run } = useGenerate();

  return (
    <div className="space-y-5">
      <ToolHeader icon={<IconImage className="h-7 w-7" />} title="Create image" subtitle="Your characters in any cartoon scene." />
      <Panel title="Your character" aside="Optional">
        <RefPicker value={ref} onChange={setRef} />
        {(ref.refId || ref.uploadUrl) && (
          <button onClick={() => setRef({})} className="mt-2 text-sm text-muted underline">Don&apos;t use a character</button>
        )}
      </Panel>
      <Panel title="Describe the picture">
        <PromptBox value={prompt} onChange={setPrompt} placeholder="My character eating ramen on a rainy Tokyo street at night…" presets={PRESETS} rows={4} />
        <AgentInline mode="image" onUse={setPrompt} seed={prompt} />
      </Panel>
      <Panel title="Shape">
        <Segmented
          options={ASPECTS.map((a) => ({ value: a, label: a, note: a === "9:16" ? "TikTok, Reels" : a === "1:1" ? "Square" : "YouTube" }))}
          value={aspect}
          onChange={setAspect}
        />
      </Panel>
      <ResultPanel gen={gen} busy={busy} error={error}>
        {gen && (
          <Link href={`/video?ref=${gen.id}`} className="flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 font-semibold hover:bg-white/10"><IconFilm /> Turn into video</Link>
        )}
      </ResultPanel>
      <CreateButton
        credits={IMAGE_CREDITS}
        busy={busy}
        disabled={!prompt.trim()}
        label="Create image"
        onClick={() => run({ tool: "image", prompt, params: { aspect, refId: ref.refId ?? null, uploadUrl: ref.uploadUrl ?? null } })}
      />
    </div>
  );
}
