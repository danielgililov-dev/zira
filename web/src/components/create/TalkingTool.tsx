"use client";

import { useState } from "react";
import { VOICES, type Voice } from "@/lib/ai/prompts";
import { CHARS_PER_SEC, TALK_SECONDS, talkingCredits } from "@/lib/plans";
import { IconMic } from "../Icons";
import { CreateButton, Panel, PromptBox, RefPicker, ResultPanel, Segmented, ToolHeader } from "./parts";
import { useGenerate } from "./useGenerate";

const PRESETS = [
  { label: "Intro", text: "Hey! I'm Nate, and every day I try one thing I've never done before. Today? Cooking for my whole family." },
  { label: "Storytime", text: "Okay so you will not believe what happened at the barbershop today. A guy walks in with a photo of his cat." },
  { label: "Hook", text: "Stop scrolling. This one trick saved me two hours every single day, and nobody talks about it." },
];

export function TalkingTool({ initialRef }: { initialRef?: string }) {
  const [script, setScript] = useState("");
  const [voice, setVoice] = useState<Voice>("Aria");
  const [seconds, setSeconds] = useState<number>(10);
  const [ref, setRef] = useState<{ refId?: string; uploadUrl?: string }>(initialRef ? { refId: initialRef } : {});
  const { gen, busy, error, run } = useGenerate();
  const max = seconds * CHARS_PER_SEC;

  return (
    <div className="space-y-5">
      <ToolHeader icon={<IconMic className="h-7 w-7" />} title="Talking Video" subtitle="Your character speaks, with a natural voice and lip-sync." />
      <Panel title="Who's talking?">
        <RefPicker value={ref} onChange={setRef} />
        <p className="mt-2 text-sm text-muted">Works best with a clear, front-facing face.</p>
      </Panel>
      <Panel title="Length">
        <Segmented
          options={TALK_SECONDS.map((s) => ({ value: s as number, label: `Up to ${s}s`, note: `${talkingCredits(s)} credits` }))}
          value={seconds}
          onChange={(s) => {
            setSeconds(s);
            setScript((t) => t.slice(0, s * CHARS_PER_SEC));
          }}
        />
      </Panel>
      <Panel title="What do they say?" aside={`${max} characters max`}>
        <PromptBox value={script} onChange={setScript} placeholder="Write the words your character says…" presets={PRESETS} max={max} rows={4} />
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
      <ResultPanel gen={gen} busy={busy} error={error} />
      <CreateButton
        credits={talkingCredits(seconds)}
        busy={busy}
        disabled={!script.trim() || (!ref.refId && !ref.uploadUrl)}
        label="Create talking video"
        onClick={() => run({ tool: "talking", prompt: script, params: { seconds, voice, refId: ref.refId ?? null, uploadUrl: ref.uploadUrl ?? null } })}
      />
    </div>
  );
}
