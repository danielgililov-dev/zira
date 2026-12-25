"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, type Generation } from "@/lib/client";
import {
  DEFAULT_IMAGE_MODEL, IMAGE_ASPECTS, IMAGE_MODELS, IMAGE_REFS_MAX, IMAGE_SIZE_NOTES, PROMPT_MAX, imageCredits, imageSizes,
  pickImageSize, type ImageAspect, type ImageModel, type ImageSize,
} from "@/lib/plans";
import { IconFilm, IconImage } from "../Icons";
import { useMe } from "../MeProvider";
import { CreateButton, type PickedRef } from "./parts";
import {
  CharacterChips, Credits, FormCard, ImageRefs, Label, LatestResult, Library, ModelMenu, Pills, PromptField, ResultsCard,
  SettingsSection, ToolShell, useMyCreations,
} from "./studio";
import { exampleList } from "@/lib/examples";
import { useGenerate } from "./useGenerate";

const SHAPE_NOTES: Record<ImageAspect, string> = { "9:16": "Story", "4:5": "Post", "1:1": "Square", "16:9": "Wide" };

type View = "latest" | "mine";

export function ImageTool({ initialRef, initialPrompt }: { initialRef?: string; initialPrompt?: string }) {
  const { me } = useMe();
  const [model, setModel] = useState<ImageModel>(DEFAULT_IMAGE_MODEL);
  const [size, setSize] = useState<ImageSize>("1K");
  const [aspect, setAspect] = useState<ImageAspect>("9:16");
  const [prompt, setPrompt] = useState(initialPrompt ?? "");
  const [refs, setRefs] = useState<PickedRef[]>([]);
  const [view, setView] = useState<View>("latest");
  const [picked, setPicked] = useState<Generation | null>(null);
  const { gen, busy, error, run } = useGenerate("image");
  const mine = useMyCreations("image", gen?.status);
  const realSize = pickImageSize(model, size);
  const credits = imageCredits(model, realSize);

  // Coming from a character or image ("Use in image"): start with it picked.
  useEffect(() => {
    if (!initialRef) return;
    api<Generation>(`/api/generations/${initialRef}`)
      .then((g) => {
        if (g.status !== "succeeded" || g.output?.kind !== "image") return;
        const kind = g.tool === "character" ? "character" : "image";
        const name = (kind === "character" && g.name?.replace(/[^\w]/g, "")) || "Image1";
        setRefs([{ refId: g.id, name, thumb: g.output.url, kind }]);
        if (kind === "character") setPrompt((p) => p || `@${name} `);
      })
      .catch(() => {});
  }, [initialRef]);

  // Start with the user's newest character picked, so examples and the assistant use it. Removing it is one tap.
  const characters = useMyCreations("character");
  const autoPicked = useRef(false);
  useEffect(() => {
    if (autoPicked.current || initialRef || !characters?.length) return;
    autoPicked.current = true;
    const g = characters[0];
    const name = g.name?.replace(/[^\w]/g, "") || "Character";
    setRefs((r) => (r.length ? r : [{ refId: g.id, name, thumb: g.output!.url, kind: "character" }]));
    setPrompt((p) => p.replaceAll("@Me", `@${name}`));
  }, [characters, initialRef]);
  const lead = refs.find((r) => r.kind === "character")?.name;

  const create = () => {
    setPicked(null);
    setView("latest");
    const ids = refs.filter((r) => r.refId);
    const uploads = refs.filter((r) => r.uploadUrl);
    // Names in the prompt (@Name) stay as typed; the image model sees the pictures in the same order.
    run({ tool: "image", prompt, params: { model, size: realSize, aspect, refIds: ids.map((r) => r.refId), uploadUrls: uploads.map((r) => r.uploadUrl) } });
  };

  const shown = picked ?? gen ?? mine?.[0] ?? null;
  const hint = !prompt.trim() ? "Describe the picture to continue" : null;

  return (
    <ToolShell
      left={
        <FormCard
          icon={<IconImage className="h-6 w-6" />}
          title="Create image"
          subtitle="Your characters in any cartoon scene."
          footer={
            <>
              <CreateButton credits={credits} busy={busy} disabled={!prompt.trim()} label="Generate image" onClick={create} />
              {hint && me?.signedIn && (me.active || me.owner) && <p className="mt-2 text-center text-sm text-muted">{hint}</p>}
            </>
          }
        >
          <ModelMenu
            icon={<IconImage className="h-5 w-5" />}
            value={model}
            onChange={(k) => {
              setModel(k);
              setSize((s) => pickImageSize(k, s));
            }}
            options={(Object.keys(IMAGE_MODELS) as ImageModel[]).map((k) => ({
              key: k, label: IMAGE_MODELS[k].label, note: IMAGE_MODELS[k].note, badge: IMAGE_MODELS[k].badge,
              credits: imageCredits(k, imageSizes(k)[0]),
            }))}
          />

          <PromptField
            label="What do you want to see?"
            value={prompt}
            onChange={setPrompt}
            max={PROMPT_MAX}
            mode="image"
            examples={exampleList("image", refs.filter((r) => r.kind === "character").map((r) => r.name))}
            names={refs.filter((r) => r.kind === "character").map((r) => r.name)}
            aspect={aspect}
            placeholder={`${lead ? `@${lead}` : "A girl"} eating ramen on a rainy street at night, neon signs, steam rising…`}
          />

          <CharacterChips value={refs} onChange={setRefs} max={IMAGE_REFS_MAX} maxTotal={IMAGE_REFS_MAX} />
          <ImageRefs value={refs} onChange={setRefs} maxTotal={IMAGE_REFS_MAX} />

          <div>
            <Label>Shape</Label>
            <Pills options={IMAGE_ASPECTS.map((a) => ({ value: a, label: a, note: SHAPE_NOTES[a] }))} value={aspect} onChange={setAspect} />
          </div>

          <SettingsSection summary={`Size ${realSize}`}>
            <div>
              <Label aside="Bigger costs more">Size</Label>
              <Pills
                options={imageSizes(model).map((s) => ({ value: s, label: s, note: <><Credits n={imageCredits(model, s)} /><span className="block">{IMAGE_SIZE_NOTES[s]}</span></> }))}
                value={realSize}
                onChange={setSize}
              />
              {model === "seedream" && <p className="mt-2 text-sm text-muted">Seedream always makes 2K or larger, for the same price.</p>}
            </div>
          </SettingsSection>
        </FormCard>
      }
      right={
        <ResultsCard
          tabs={[{ value: "latest", label: "Latest" }, { value: "mine", label: `My images${mine?.length ? ` · ${mine.length}` : ""}` }]}
          view={view}
          onView={setView}
        >
          {view === "latest" ? (
            <LatestResult
              shown={shown}
              busy={busy}
              error={error}
              busyTitle="Painting your image…"
              busyText="Usually under a minute. You can leave this page."
              empty={{ icon: <IconImage className="h-8 w-8" />, title: "Your image shows up here", text: "Cast your characters, describe the scene, and pick a shape." }}
              actions={(g) => (
                <Link href={`/video?ref=${g.id}`} className="btn-grad flex items-center gap-2 rounded-full px-6 py-3 font-display">
                  <IconFilm className="h-5 w-5" /> Turn into video
                </Link>
              )}
            />
          ) : (
            <Library
              items={mine}
              emptyText="No images yet. Make your first one on the left."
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
