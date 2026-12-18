"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { download, post } from "@/lib/client";
import { CHARACTER_CREDITS, videoCredits } from "@/lib/plans";
import { IconArrow, IconDownload } from "../Icons";
import { useMe } from "../MeProvider";
import { CHARACTER_PRESETS } from "./CharacterTool";
import { CreateButton, Media, PromptBox } from "./parts";
import { useGenerate } from "./useGenerate";

const STEPS = ["Character", "Video", "Save"] as const;
const VIDEO_PRESETS = [
  { label: "Shocked", text: "The character opens a pizza box, freezes, and their jaw drops in total shock as the camera pushes in" },
  { label: "Wave", text: "The character turns to the camera, grins and gives a big friendly wave" },
  { label: "Dance", text: "The character breaks into a confident little dance, spinning once and pointing at the camera" },
];

/** The 3-step guide for new accounts: describe a character, animate it, save it. */
export function FirstRun() {
  const router = useRouter();
  const { refresh } = useMe();
  const [step, setStep] = useState(0);
  const [desc, setDesc] = useState("");
  const [motion, setMotion] = useState("");
  const character = useGenerate();
  const video = useGenerate();

  const finish = async (to: string) => {
    await post("/api/onboarded", {}).catch(() => null);
    await refresh();
    router.push(to);
  };

  const charReady = character.gen?.status === "succeeded";
  const videoReady = video.gen?.status === "succeeded";

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-line bg-panel p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            {STEPS.map((s, i) => (
              <span key={s} className="flex items-center gap-2">
                <span className={i === step ? "text-gradient" : i < step ? "text-foreground" : "text-muted"}>{s}</span>
                {i < STEPS.length - 1 && <IconArrow className="h-4 w-4 text-muted" />}
              </span>
            ))}
          </div>
          <button onClick={() => finish("/create")} className="font-semibold">Skip</button>
        </div>
        <h1 className="mt-6 font-display text-3xl font-extrabold">
          {step === 0 ? "Describe your character." : step === 1 ? "Now make them move." : "Save your video."}
        </h1>
        <p className="mt-2 text-muted">
          {step === 0 ? "Describe their hair, clothes and personality." : step === 1 ? "Say what happens in 5 seconds." : "Download it or find it any time in My creations."}
        </p>
      </div>

      {step === 0 && (
        <>
          <PromptBox value={desc} onChange={setDesc} placeholder={CHARACTER_PRESETS[0].text} presets={CHARACTER_PRESETS.slice(0, 3)} example={CHARACTER_PRESETS[0].text} />
          {(character.busy || character.gen || character.error) && (
            <div className="rounded-3xl border border-line bg-panel p-4">
              {character.busy && <div className="progress-shimmer bg-grad h-2 rounded-full" />}
              {character.error && <p className="text-amber">{character.error}</p>}
              {charReady && character.gen && <Media gen={character.gen} />}
            </div>
          )}
          {charReady ? (
            <button onClick={() => setStep(1)} className="btn-grad flex w-full items-center justify-center gap-2 rounded-2xl py-4 font-display text-xl">Next: make a video <IconArrow /></button>
          ) : (
            <CreateButton credits={CHARACTER_CREDITS} busy={character.busy} disabled={!desc.trim()} label="Create character"
              onClick={() => character.run({ tool: "character", prompt: desc, name: "My character", params: { base: "any", style: "cartoon3d" } })} />
          )}
        </>
      )}

      {step === 1 && character.gen && (
        <>
          <PromptBox value={motion} onChange={setMotion} placeholder={VIDEO_PRESETS[0].text} presets={VIDEO_PRESETS} rows={3} />
          {(video.busy || video.error) && (
            <div className="rounded-3xl border border-line bg-panel p-4">
              {video.busy && <div className="progress-shimmer bg-grad h-2 rounded-full" />}
              {video.error && <p className="text-amber">{video.error}</p>}
            </div>
          )}
          {videoReady ? (
            <button onClick={() => setStep(2)} className="btn-grad flex w-full items-center justify-center gap-2 rounded-2xl py-4 font-display text-xl">Next: save <IconArrow /></button>
          ) : (
            <CreateButton credits={videoCredits("standard", 5)} busy={video.busy} disabled={!motion.trim()} label="Create video"
              onClick={() => video.run({ tool: "video", prompt: motion, params: { quality: "standard", seconds: 5, refId: character.gen!.id } })} />
          )}
        </>
      )}

      {step === 2 && video.gen && (
        <>
          <div className="rounded-3xl border border-line bg-panel p-4"><Media gen={video.gen} /></div>
          <button onClick={() => download(video.gen!.output!.url, "zira-first-video.mp4")} className="btn-grad flex w-full items-center justify-center gap-2 rounded-2xl py-4 font-display text-xl">
            <IconDownload /> Download
          </button>
          <button onClick={() => finish("/creations")} className="w-full rounded-2xl border border-line py-4 font-semibold">Go to My creations</button>
        </>
      )}
      <p className="text-center text-sm text-muted">
        Prefer the full tools? <Link href="/character" className="underline">Character Creator</Link> · <Link href="/video" className="underline">Video</Link>
      </p>
    </div>
  );
}
