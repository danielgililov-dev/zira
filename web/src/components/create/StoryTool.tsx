"use client";

import { useState } from "react";
import { STORY_MAX, STORY_MIN, STORY_PROMPT_MAX, STORY_STEP, STORY_VOICE_MAX, storyCredits, storyScenes } from "@/lib/plans";
import type { CaptionStyleKey } from "@/lib/captions";
import { IconFilm } from "../Icons";
import { CaptionPicker } from "./CaptionPicker";
import { CreateButton, Panel, PromptBox, RefPicker, ResultPanel, Segmented, ToolHeader } from "./parts";
import { useGenerate } from "./useGenerate";

// Each button cycles through its own pool of ideas (free: no AI call). Original scenarios only.
const PRESETS = [
  {
    label: "Day in my life",
    text: "A day in my life as a barista in a cosy city café: opening up at sunrise, my first latte art fail, a regular who orders the weirdest drink, and closing up while it rains outside. Funny and warm.",
    more: [
      "A day in my life as a dog walker with six dogs at once: one steals a sandwich, one refuses to move, and one makes friends with a duck. End with all of us asleep in a heap.",
      "A day in my life working the night shift at a tiny 24-hour diner: the 3am regulars, a surprise rush, a broken jukebox that only plays one song, and sunrise over the parking lot.",
      "A day in my life as a florist on Valentine's Day: a mountain of roses, a panicked customer with a very specific request, a delivery across town, and one last bouquet for myself.",
      "A day in my life living on a houseboat: waking up to ducks, cooking in the world's smallest kitchen, a surprise storm, and a calm golden sunset on the deck.",
      "A day in my life as a beginner baker opening my first market stall: burnt first batch, a line that suddenly appears, selling out, and counting coins in the van.",
      "A day in my life as a zookeeper's assistant: feeding a very picky penguin, a giraffe that steals my hat, and a quiet moment with a sleepy red panda at closing time.",
      "A day in my life moving to a new city alone: getting lost on the subway, finding a perfect tiny bakery, a failed attempt at small talk, and my first night on the balcony.",
    ],
  },
  {
    label: "Tips video",
    text: "Three quick tips to wake up earlier without hating it, told straight to camera with a bit of humour, with one scene of me actually getting out of bed at 6am.",
    more: [
      "Three tips to keep houseplants alive when you forget everything, told to camera, with a dramatic before-and-after of my once-dying fern.",
      "Four quick tips to pack a carry-on for a week, with one scene of me sitting on the suitcase to close it. Fast, funny and actually useful.",
      "Three tips for making friends in a new city, from someone who used to eat lunch alone, ending with a group photo at a picnic.",
      "Three ways to stop doom-scrolling before bed, told honestly, with one scene of me hiding my phone in the fridge.",
      "Three tips for cooking a fancy-looking dinner on a tiny budget, with a reveal of the final plate by candlelight.",
      "Three tips to actually stick to the gym, from someone who quit five times, ending with me finally doing one pull-up.",
      "Three money-saving tips that don't feel like punishment, told to camera, with a scene of me dropping coins into a jar shaped like a pig.",
    ],
  },
  {
    label: "Storytime",
    text: "Storytime: the time I got locked out of my apartment in my pyjamas and ended up at my neighbour's birthday party. Start with a strong hook and end on a funny twist.",
    more: [
      "Storytime: I accidentally joined a marathon because I followed the wrong crowd to get coffee. Strong hook, chaotic middle, and I somehow get a medal at the end.",
      "Storytime: a parrot at the pet shop kept repeating my name, and I found out why. Start with a hook and end with a twist nobody sees coming.",
      "Storytime: I got stuck in an elevator with a stranger for an hour and we planned an entire imaginary restaurant together. End with us actually opening it.",
      "Storytime: I bought a 'haunted' lamp at a garage sale as a joke, and it started flickering every time someone lied. Funny, a bit spooky, with a twist.",
      "Storytime: I tried to surprise my best friend at the airport with a giant sign and greeted the wrong person. End with a wholesome twist.",
      "Storytime: my phone autocorrected a text to my boss into a dinner invitation, and he said yes. Strong hook, awkward dinner, funny ending.",
      "Storytime: I found a message in a bottle on the beach and decided to answer it. End with a surprising reply.",
    ],
  },
];

export function StoryTool({ initialRef }: { initialRef?: string }) {
  const [idea, setIdea] = useState("");
  const [voiceDesc, setVoiceDesc] = useState("");
  const [seconds, setSeconds] = useState(30);
  const [aspect, setAspect] = useState<"9:16" | "16:9">("9:16");
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleKey>("pop");
  const [ref, setRef] = useState<{ refId?: string; uploadUrl?: string }>(initialRef ? { refId: initialRef } : {});
  const { gen, busy, error, run } = useGenerate();

  return (
    <div className="space-y-5">
      <ToolHeader
        icon={<IconFilm className="h-7 w-7" />}
        title="Full Video"
        subtitle="One prompt becomes a short animated movie: fast cuts, your characters talking to each other with lip-sync, sound effects and captions, at exactly the length you pick."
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
      <Panel title="Your character's voice" aside="Optional">
        <input
          value={voiceDesc}
          onChange={(e) => setVoiceDesc(e.target.value.slice(0, STORY_VOICE_MAX))}
          placeholder="e.g. young woman, bright and playful, a little sarcastic, British accent"
          maxLength={STORY_VOICE_MAX}
          className="w-full rounded-2xl border border-line bg-[#1f1f26] px-4 py-3 text-sm outline-none transition placeholder:text-muted focus:border-brand"
          aria-label="Describe your character's voice"
        />
        <p className="mt-2 text-sm text-muted">
          Describe how they sound, or leave it empty and we&apos;ll pick a voice that fits them. For other characters, describe
          their voice in your prompt (e.g. &ldquo;a grumpy old parrot with a raspy voice&rdquo;). Each character keeps one voice
          for the whole video.
        </p>
      </Panel>
      <Panel title="Captions" aside="Included in the price">
        <CaptionPicker value={captionStyle} onChange={setCaptionStyle} />
      </Panel>
      <ResultPanel gen={gen} busy={busy} error={error} />
      <CreateButton
        credits={storyCredits(seconds)}
        busy={busy}
        disabled={!idea.trim() || (!ref.refId && !ref.uploadUrl)}
        label="Create full video"
        onClick={() =>
          run({ tool: "story", prompt: idea, params: { seconds, voiceDesc, aspect, captionStyle, refId: ref.refId ?? null, uploadUrl: ref.uploadUrl ?? null } })
        }
      />
    </div>
  );
}
