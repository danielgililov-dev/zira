"use client";

import Link from "next/link";
import { useState } from "react";
import { CHARACTER_BASES, CHARACTER_STYLES, type CharacterBase, type CharacterStyle } from "@/lib/ai/prompts";
import { CHARACTER_CREDITS } from "@/lib/plans";
import { IconCheck, IconFilm, IconImage, IconMic, IconUser } from "../Icons";
import { CreateButton, Panel, PromptBox, ResultPanel, Segmented, ToolHeader } from "./parts";
import { Turnaround } from "./Turnaround";
import { useGenerate } from "./useGenerate";

export const CHARACTER_PRESETS = [
  { label: "Barber", text: "A young adult barber with curly dark hair, a white T-shirt, a gold chain and a confident smile." },
  { label: "Chef", text: "A cheerful chef in his thirties with a neat beard, a white chef jacket, rolled sleeves and a tea towel on his shoulder." },
  { label: "Skater", text: "A laid-back skater with messy blonde hair, an oversized hoodie, baggy jeans and scuffed sneakers." },
  { label: "Gamer", text: "A focused gamer with short pink hair, round glasses, a black graphic tee and wireless headphones around her neck." },
  { label: "Grandma", text: "A warm, funny grandmother with silver hair in a bun, a knitted cardigan and reading glasses on a chain." },
];

export function CharacterTool() {
  const [base, setBase] = useState<CharacterBase>("boy");
  const [style, setStyle] = useState<CharacterStyle>("cartoon3d");
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const { gen, busy, error, run } = useGenerate();

  return (
    <div className="space-y-5">
      <ToolHeader icon={<IconUser className="h-7 w-7" />} title="Character Creator" subtitle="Original characters. Every angle." />

      <Panel title="Choose your character">
        <div className="grid grid-cols-3 gap-3">
          {(Object.keys(CHARACTER_BASES) as CharacterBase[]).map((b) => (
            <button
              key={b}
              onClick={() => setBase(b)}
              className={`overflow-hidden rounded-2xl border-2 text-left transition ${base === b ? "border-brand bg-brand/10 glow" : "border-line"}`}
            >
              <div className="aspect-[3/4]">
                <Turnaround kind={b} />
              </div>
              <div className="flex items-center justify-between gap-1 px-3 py-3 font-display text-base font-bold md:text-lg">
                {CHARACTER_BASES[b].label}
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${base === b ? "btn-grad" : "border border-line"}`}>
                  {base === b && <IconCheck className="h-4 w-4" />}
                </span>
              </div>
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">Visual reference: you get one sheet showing your character from the front, sides and back.</p>
      </Panel>

      <Panel title="Style">
        <Segmented
          options={(Object.keys(CHARACTER_STYLES) as CharacterStyle[]).map((s) => ({ value: s, label: CHARACTER_STYLES[s].label }))}
          value={style}
          onChange={setStyle}
        />
      </Panel>

      <Panel title="Describe your character" aside="Hair, clothes and personality">
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 40))}
          placeholder="Name (e.g. Nate)"
          className="mb-3 w-full rounded-2xl border border-line bg-[#1f1f26] px-4 py-3 text-lg outline-none focus:border-brand/60"
        />
        <PromptBox
          value={desc}
          onChange={setDesc}
          placeholder="Messy black hair, oversized hoodie, blue jeans, always grinning…"
          presets={CHARACTER_PRESETS}
          example={CHARACTER_PRESETS[0].text}
        />
      </Panel>

      <ResultPanel gen={gen} busy={busy} error={error}>
        {gen && (
          <>
            <Link href={`/video?ref=${gen.id}`} className="flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 font-semibold hover:bg-white/10"><IconFilm /> Make a video</Link>
            <Link href={`/talking?ref=${gen.id}`} className="flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 font-semibold hover:bg-white/10"><IconMic /> Make them talk</Link>
            <Link href={`/story?ref=${gen.id}`} className="flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 font-semibold hover:bg-white/10"><IconFilm /> Make a full video</Link>
            <Link href={`/image?ref=${gen.id}`} className="flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 font-semibold hover:bg-white/10"><IconImage /> Put them in a scene</Link>
          </>
        )}
      </ResultPanel>

      <CreateButton
        credits={CHARACTER_CREDITS}
        busy={busy}
        disabled={!desc.trim()}
        label="Create character"
        onClick={() => run({ tool: "character", prompt: desc, name, params: { base, style } })}
      />
    </div>
  );
}
