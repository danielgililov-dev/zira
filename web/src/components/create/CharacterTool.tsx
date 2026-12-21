"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CHARACTER_BASES, PHOTO_AGES, type CharacterBase, type PhotoAge } from "@/lib/ai/prompts";
import { CHARACTER_CREDITS } from "@/lib/plans";
import { IconCheck, IconFilm, IconImage, IconUpload, IconUser } from "../Icons";
import { CreateButton, Panel, PromptBox, ResultPanel, Segmented, ToolHeader, useUpload } from "./parts";
import { Turnaround } from "./Turnaround";
import { useGenerate } from "./useGenerate";

export const CHARACTER_PRESETS = [
  { label: "Barber", text: "Curly dark hair, a white T-shirt, a gold chain and a confident smile." },
  { label: "Chef", text: "A neat beard, a white chef jacket with rolled sleeves and a tea towel on the shoulder." },
  { label: "Skater", text: "Messy blonde hair, an oversized hoodie, baggy jeans and scuffed sneakers." },
  { label: "Gamer", text: "Short pink hair, round glasses, a black graphic tee and headphones around the neck." },
  { label: "Superhero", text: "A bright red suit with a lightning bolt on the chest, a flowing cape and a big heroic grin." },
];

const PHOTO_PRESETS = [
  { label: "As is", text: "" },
  { label: "Superhero", text: "Wearing a superhero suit with a cape." },
  { label: "Astronaut", text: "Wearing a white astronaut suit." },
  { label: "Footballer", text: "Wearing a football kit with the number 10." },
];

type Source = "describe" | "photo";

export function CharacterTool({ fromPhoto = false }: { fromPhoto?: boolean }) {
  const [source, setSource] = useState<Source>(fromPhoto ? "photo" : "describe");
  const [base, setBase] = useState<CharacterBase>("boy");
  const [age, setAge] = useState<PhotoAge>("auto");
  const [photo, setPhoto] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const { upload, uploading, err } = useUpload();
  const { gen, busy, error, run } = useGenerate();

  const ready = source === "photo" ? Boolean(photo) && consent : Boolean(desc.trim());
  const create = () =>
    run(
      source === "photo"
        ? { tool: "character", prompt: desc, name, params: { source, age, uploadUrl: photo, consent } }
        : { tool: "character", prompt: desc, name, params: { source, base } },
    );

  return (
    <div className="space-y-5">
      <ToolHeader icon={<IconUser className="h-7 w-7" />} title="Characters" subtitle="Make a cartoon star, or turn yourself into one." />

      <Segmented
        options={[
          { value: "describe" as Source, label: "Describe", note: "Start from a preset" },
          { value: "photo" as Source, label: "From a photo", note: "Make yourself a cartoon" },
        ]}
        value={source}
        onChange={setSource}
      />

      {source === "describe" ? (
        <Panel title="Who are they?">
          <div className="grid grid-cols-4 gap-2.5 md:gap-3">
            {(Object.keys(CHARACTER_BASES) as CharacterBase[]).map((b) => (
              <button
                key={b}
                onClick={() => setBase(b)}
                className={`overflow-hidden rounded-2xl border-2 text-left transition ${base === b ? "border-brand bg-brand/10 glow" : "border-line"}`}
              >
                <div className="aspect-[3/4]">
                  <Turnaround kind={b} />
                </div>
                <div className="flex items-center justify-between gap-1 px-2.5 py-2 font-display text-sm font-bold md:text-base">
                  {CHARACTER_BASES[b].label}
                  {base === b && (
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full btn-grad">
                      <IconCheck className="h-3 w-3" />
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">You get one sheet showing your character from every angle, plus a face close-up. It keeps them looking the same in every video.</p>
        </Panel>
      ) : (
        <Panel title="Your photo" aside="A clear, front-facing photo works best">
          <div className="flex gap-4">
            <button
              onClick={() => file.current?.click()}
              className={`grid h-44 w-36 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-dashed transition ${photo ? "border-pink" : "border-line hover:border-brand/60"}`}
            >
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="Your photo" className="h-full w-full object-cover" />
              ) : (
                <span className="flex flex-col items-center gap-1 text-sm font-semibold text-muted">
                  <IconUpload className="h-7 w-7" />
                  {uploading ? "Uploading…" : "Upload photo"}
                </span>
              )}
            </button>
            <input
              ref={file}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) {
                  const url = await upload(f);
                  if (url) setPhoto(url);
                }
              }}
            />
            <div className="min-w-0 flex-1 space-y-3">
              <div className="text-sm font-semibold">Show them as</div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(PHOTO_AGES) as PhotoAge[]).map((a) => (
                  <button
                    key={a}
                    onClick={() => setAge(a)}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${age === a ? "border-brand bg-brand/10" : "border-line"}`}
                  >
                    {PHOTO_AGES[a].label}
                  </button>
                ))}
              </div>
              {photo && (
                <button onClick={() => file.current?.click()} className="text-sm text-muted underline">Use a different photo</button>
              )}
            </div>
          </div>
          {err && <p className="mt-2 text-sm text-amber">{err}</p>}
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-[#1f1f26] p-4 text-sm">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#8183f4]" />
            <span>This is me, or I have the person&apos;s permission to use this photo. (Parents: only upload your own child&apos;s photo.)</span>
          </label>
        </Panel>
      )}

      <Panel title={source === "photo" ? "Any changes?" : "Describe them"} aside={source === "photo" ? "Optional" : "Hair, clothes, personality"}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 40))}
          placeholder="Name, e.g. Nate (then use @Nate)"
          className="mb-3 w-full rounded-2xl border border-line bg-[#1f1f26] px-4 py-3 text-lg outline-none focus:border-brand/60"
        />
        {source === "photo" ? (
          <PromptBox value={desc} onChange={setDesc} placeholder="Keep my look, but give me a red hoodie…" presets={PHOTO_PRESETS} rows={3} />
        ) : (
          <PromptBox
            value={desc}
            onChange={setDesc}
            placeholder="Messy black hair, oversized hoodie, blue jeans, always grinning…"
            presets={CHARACTER_PRESETS}
            example={CHARACTER_PRESETS[0].text}
          />
        )}
      </Panel>

      <ResultPanel gen={gen} busy={busy} error={error}>
        {gen && (
          <>
            <Link href={`/video?ref=${gen.id}`} className="flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 font-semibold hover:bg-white/10"><IconFilm /> Make a video</Link>
            <Link href={`/image?ref=${gen.id}`} className="flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 font-semibold hover:bg-white/10"><IconImage /> Put them in a scene</Link>
          </>
        )}
      </ResultPanel>

      <CreateButton credits={CHARACTER_CREDITS} busy={busy} disabled={!ready} label="Create character" onClick={create} />
    </div>
  );
}
