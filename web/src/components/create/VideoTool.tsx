"use client";

import { useEffect, useState } from "react";
import { ASPECTS, type Aspect } from "@/lib/ai/prompts";
import { api, type Generation } from "@/lib/client";
import {
  DEFAULT_VIDEO_MODEL, VIDEO_CHARACTERS_MAX, VIDEO_FAMILIES, VIDEO_MODELS, VIDEO_PROMPT_MAX, VIDEO_REFS_MAX, clampSeconds,
  familyOf, videoCredits, type VideoModel,
} from "@/lib/plans";
import { IconFilm } from "../Icons";
import { useMe } from "../MeProvider";
import { CreateButton, type PickedRef } from "./parts";
import {
  CharacterChips, Credits, FormCard, ImageRefs, Label, LatestResult, Library, ModelMenu, Pills, PromptField, ResultsCard,
  SettingsSection, ToolShell, useMyCreations,
} from "./studio";
import { useGenerate } from "./useGenerate";

const EXAMPLES = [
  "@Nate opens a pizza box, freezes, and his jaw drops. Close-up: \"Who ate my pizza?!\" Cut to his dog licking its lips.",
  "@Nate dribbles past three defenders in a packed stadium, slow-motion kick, the ball hits the net, the crowd roars and he slides on his knees.",
  "Grandma whispers \"Don't tell your mum\" and hands @Nate a giant cookie. He takes a bite, eyes go wide, and he starts dancing.",
];

const SHAPE_NOTES: Record<Aspect, string> = { "9:16": "TikTok, Reels", "1:1": "Square", "16:9": "YouTube" };

type View = "latest" | "mine";

export function VideoTool({ initialRef, initialPrompt }: { initialRef?: string; initialPrompt?: string }) {
  const { me } = useMe();
  const [prompt, setPrompt] = useState(initialPrompt ?? "");
  const [model, setModel] = useState<VideoModel>(DEFAULT_VIDEO_MODEL);
  const [seconds, setSeconds] = useState(10);
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [sound, setSound] = useState(true);
  const [refs, setRefs] = useState<PickedRef[]>([]);
  const [view, setView] = useState<View>("latest");
  const [picked, setPicked] = useState<Generation | null>(null);
  const { gen, busy, error, run } = useGenerate();
  const mine = useMyCreations("video", gen?.status);
  const m = VIDEO_MODELS[model];
  const family = familyOf(model);
  const length = clampSeconds(model, seconds);
  const credits = videoCredits(model, length, sound);
  const quality = family.qualities.find((q) => q.model === model)?.label ?? "";
  const soundCostsMore = m.perSec !== m.perSecSilent;

  // Coming from "Use in video" on a character or image: start with it picked (and @mentioned, for a character).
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
    setPicked(null);
    setView("latest");
    const ids = refs.filter((r) => r.refId);
    const uploads = refs.filter((r) => r.uploadUrl);
    run({
      tool: "video",
      prompt,
      params: {
        model, seconds: length, aspect, sound,
        refIds: ids.map((r) => r.refId),
        uploadUrls: uploads.map((r) => r.uploadUrl),
        refNames: [...ids, ...uploads].map((r) => r.name),
      },
    });
  };

  const mention = (name: string) => setPrompt((p) => `${p}${p && !p.endsWith(" ") ? " " : ""}@${name} `.slice(0, VIDEO_PROMPT_MAX));
  const shown = picked ?? gen ?? mine?.[0] ?? null;
  const hint = !prompt.trim() ? "Describe what happens to continue" : null;

  return (
    <ToolShell
      left={
        <FormCard
          icon={<IconFilm className="h-6 w-6" />}
          title="Video generator"
          subtitle="Cartoon scenes with voices and sound."
          footer={
            <>
              <CreateButton credits={credits} busy={busy} disabled={!prompt.trim()} label="Generate video" onClick={create} />
              {hint && me?.signedIn && (me.active || me.owner) && <p className="mt-2 text-center text-sm text-muted">{hint}</p>}
            </>
          }
        >
          <ModelMenu
            icon={<IconFilm className="h-5 w-5" />}
            value={family.key}
            onChange={(k) => {
              const f = VIDEO_FAMILIES.find((x) => x.key === k)!;
              setModel(f.qualities[0].model);
            }}
            options={VIDEO_FAMILIES.map((f) => ({
              key: f.key, label: f.label, note: f.note, badge: f.badge,
              credits: videoCredits(f.qualities[0].model, VIDEO_MODELS[f.qualities[0].model].min, false),
            }))}
          />

          <PromptField
            label="What happens?"
            value={prompt}
            onChange={setPrompt}
            max={VIDEO_PROMPT_MAX}
            mode="video"
            examples={EXAMPLES}
            placeholder='Describe the scene, the action and what they say. Close-up: @Nate shouts "No way!"…'
            above={refs.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {refs.map((r) => (
                  <button key={r.name} type="button" onClick={() => mention(r.name)} className="chip rounded-full px-3 py-1 text-sm font-semibold">@{r.name}</button>
                ))}
              </div>
            )}
          />

          <div>
            <Label aside={<Credits n={credits} />}>Length · {length} s</Label>
            <input
              type="range"
              min={m.min}
              max={m.max}
              value={length}
              onChange={(e) => setSeconds(Number(e.target.value))}
              className="w-full accent-[#f2609e]"
              aria-label="Video length in seconds"
            />
            <div className="mt-1 flex justify-between text-xs text-muted"><span>{m.min} s</span><span>{m.max} s</span></div>
          </div>

          <CharacterChips value={refs} onChange={setRefs} max={VIDEO_CHARACTERS_MAX} maxTotal={VIDEO_REFS_MAX} />
          <ImageRefs value={refs} onChange={setRefs} maxTotal={VIDEO_REFS_MAX} label="Your own images" />

          <SettingsSection summary={`${quality} · ${aspect}${sound ? "" : " · no sound"}`}>
            <div>
              <Label aside="Higher costs more">Quality</Label>
              <Pills
                options={family.qualities.map((q) => ({ value: q.model as VideoModel, label: q.label, note: <Credits n={videoCredits(q.model, clampSeconds(q.model, seconds), sound)} /> }))}
                value={model}
                onChange={setModel}
              />
            </div>
            <div>
              <Label>Shape</Label>
              <Pills options={ASPECTS.map((a) => ({ value: a, label: a, note: SHAPE_NOTES[a] }))} value={aspect} onChange={setAspect} />
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-[#0c0c10] p-3.5">
              <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#8183f4]" />
              <span>
                <span className="font-semibold">Voices and sound</span>
                <span className="block text-sm text-muted">
                  Dialogue with lip-sync, sound effects and ambience.{soundCostsMore ? " Turning it off costs fewer credits." : ""}
                </span>
              </span>
            </label>
            <p className="text-sm text-muted">Rendering takes a few minutes. You can leave the page; it&apos;ll be waiting in My videos.</p>
          </SettingsSection>
        </FormCard>
      }
      right={
        <ResultsCard
          tabs={[{ value: "latest", label: "Latest" }, { value: "mine", label: `My videos${mine?.length ? ` · ${mine.length}` : ""}` }]}
          view={view}
          onView={setView}
        >
          {view === "latest" ? (
            <LatestResult
              shown={shown}
              busy={busy}
              error={error}
              busyTitle={typeof gen?.provider_state?.progress === "string" ? gen.provider_state.progress : "Animating your video…"}
              busyText="Videos take a few minutes. You can leave this page."
              empty={{ icon: <IconFilm className="h-8 w-8" />, title: "Your video shows up here", text: "Pick your characters, say what happens, and hit Generate." }}
            />
          ) : (
            <Library
              items={mine}
              aspect="aspect-[9/16]"
              emptyText="No videos yet. Make your first one on the left."
              onPick={(g) => {
                setPicked(g);
                setView("latest");
              }}
            />
          )}
        </ResultsCard>
      }
    />
  );
}
