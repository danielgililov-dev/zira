"use client";

import Link from "next/link";
import { useState } from "react";
import { BRIEF_LENGTHS, BRIEF_MOODS, BRIEF_SCENES, BRIEF_SHAPES, type Brief } from "@/lib/brief";
import { AGENT_CREDITS } from "@/lib/plans";
import { IconCheck, IconFilm, IconImage, IconSparkle } from "../Icons";
import { useMe } from "../MeProvider";
import { CreateButton } from "./parts";
import { field, FormCard, Label, Pills, ResultsCard, SettingsSection, ToolShell, useMyCreations } from "./studio";
import { useAgent } from "./useAgent";

const IDEA_MAX = 600;
const KIND_LABELS: Record<Brief["kind"], string> = { video: "Video", image: "Image", ideas: "Story ideas" };
const PLACEHOLDERS: Record<Brief["kind"], string> = {
  video: "My dog steals my pizza and I chase him around the house…",
  image: "Me as a pirate captain on a ship made of candy…",
  ideas: "Funny things that could happen to me and my grandma at the beach…",
};

interface Result {
  id: number;
  brief: Brief;
  idea: string;
  reply: string;
  prompt: string | null;
  ideas: string[];
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 font-display font-bold hover:bg-white/10"
    >
      {done ? <><IconCheck className="h-4 w-4" /> Copied</> : "Copy"}
    </button>
  );
}

export function PromptTool() {
  const { me } = useMe();
  const { ask, busy, error } = useAgent();
  const [kind, setKind] = useState<Brief["kind"]>("video");
  const [idea, setIdea] = useState("");
  const [seconds, setSeconds] = useState<Brief["seconds"]>(10);
  const [shape, setShape] = useState<Brief["shape"]>("9:16");
  const [mood, setMood] = useState<Brief["mood"]>("funny");
  const [scenes, setScenes] = useState<Brief["scenes"]>(3);
  const [results, setResults] = useState<Result[]>([]);

  // Their own characters star in the prompt unless the idea already @mentions someone.
  const characters = useMyCreations("character");
  const names = (characters ?? []).slice(0, 3).map((g) => g.name?.replace(/[^\w]/g, "") || "Character");

  const write = async () => {
    const brief: Brief = { kind, seconds, shape, mood, scenes };
    const cast = names.length && !idea.includes("@") ? `\n\nStarring my characters: ${names.map((n) => `@${n}`).join(", ")}.` : "";
    const r = await ask(idea.trim() + cast, kind === "ideas" ? "agent" : kind, [], brief);
    if (r) setResults((list) => [{ id: Date.now(), brief, idea: idea.trim(), reply: r.reply, prompt: r.prompt, ideas: r.ideas ?? [] }, ...list].slice(0, 20));
  };

  const summary = [shape, BRIEF_MOODS[mood], kind === "video" ? `${scenes} scene${scenes > 1 ? "s" : ""}` : null].filter(Boolean).join(" · ");
  const hint = !idea.trim() ? "Type your idea to continue" : null;

  return (
    <ToolShell
      left={
        <FormCard
          icon={<IconSparkle className="h-6 w-6" />}
          title="Prompt Assistant"
          subtitle="Your idea in any language, turned into a ready prompt."
          footer={
            <>
              <CreateButton credits={AGENT_CREDITS} busy={busy} disabled={!idea.trim()} label={kind === "ideas" ? "Get story ideas" : "Write the prompt"} onClick={write} />
              {hint && me?.signedIn && (me.active || me.owner) && <p className="mt-2 text-center text-sm text-muted">{hint}</p>}
            </>
          }
        >
          <div>
            <Label>What do you need?</Label>
            <Pills big options={(Object.keys(KIND_LABELS) as Brief["kind"][]).map((k) => ({ value: k, label: KIND_LABELS[k] }))} value={kind} onChange={setKind} />
          </div>

          <div>
            <Label aside={`${idea.length}/${IDEA_MAX}`}>Your idea</Label>
            <textarea
              value={idea}
              onChange={(e) => setIdea(e.target.value.slice(0, IDEA_MAX))}
              rows={6}
              placeholder={PLACEHOLDERS[kind]}
              className={`${field} resize-none leading-relaxed`}
            />
            <p className="mt-2 text-sm text-muted">Mention your characters with @ and their name. Any language works.</p>
          </div>

          {kind === "video" && (
            <div>
              <Label>Video length</Label>
              <Pills options={BRIEF_LENGTHS.map((s) => ({ value: s, label: `${s}s` }))} value={seconds} onChange={setSeconds} />
            </div>
          )}

          <SettingsSection summary={summary}>
            <div>
              <Label>Shape</Label>
              <Pills options={BRIEF_SHAPES.map((s) => ({ value: s, label: s }))} value={shape} onChange={setShape} />
            </div>
            <div>
              <Label>Mood</Label>
              <Pills options={(Object.keys(BRIEF_MOODS) as Brief["mood"][]).map((k) => ({ value: k, label: BRIEF_MOODS[k] }))} value={mood} onChange={setMood} />
            </div>
            {kind === "video" && (
              <div>
                <Label>Scenes</Label>
                <Pills options={BRIEF_SCENES.map((n) => ({ value: n, label: String(n) }))} value={scenes} onChange={setScenes} />
              </div>
            )}
          </SettingsSection>
        </FormCard>
      }
      right={
        <ResultsCard tabs={[{ value: "prompt", label: "Your prompt" }]} view="prompt" onView={() => {}}>
          <div className="min-h-0 flex-1 overflow-y-auto p-5 md:p-6">
            {busy && (
              <div className="mb-5 rounded-2xl border border-line bg-[#0c0c10] p-5">
                <div className="h-2 overflow-hidden rounded-full bg-line"><div className="progress-shimmer bg-grad h-full w-full" /></div>
                <p className="mt-3 font-display font-bold">Writing…</p>
              </div>
            )}
            {error && <p className="mb-5 rounded-2xl border border-amber/30 bg-amber/10 p-4 text-amber">{error}</p>}
            {results.length === 0 && !busy ? (
              <div className="grid h-full place-items-center">
                <div className="max-w-sm text-center">
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand/10 text-brand"><IconSparkle className="h-8 w-8" /></div>
                  <p className="mt-4 font-display text-xl font-bold">Your prompt will show up here</p>
                  <p className="mt-1 text-muted">Then one click sends it to the Video generator or Create image.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {results.map((r) => (
                  <article key={r.id} className="rounded-2xl border border-line bg-[#0c0c10] p-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted">
                      <span className="rounded-full bg-brand/15 px-2.5 py-1 text-brand">{KIND_LABELS[r.brief.kind]}</span>
                      {r.brief.kind === "video" && <span>{r.brief.seconds}s</span>}
                      <span>{r.brief.shape}</span>
                      <span>{BRIEF_MOODS[r.brief.mood]}</span>
                    </div>
                    <p className="mt-3 text-sm text-muted">“{r.idea}”</p>
                    {r.prompt && (
                      <>
                        <p className="mt-3 whitespace-pre-line leading-relaxed">{r.prompt}</p>
                        <div className="mt-4 flex flex-wrap gap-3">
                          <CopyButton text={r.prompt} />
                          {r.brief.kind === "image" ? (
                            <Link href={`/image?prompt=${encodeURIComponent(r.prompt)}`} className="btn-grad flex items-center gap-2 rounded-full px-5 py-2.5 font-display">
                              <IconImage className="h-5 w-5" /> Use in Create image
                            </Link>
                          ) : (
                            <Link href={`/video?prompt=${encodeURIComponent(r.prompt)}`} className="btn-grad flex items-center gap-2 rounded-full px-5 py-2.5 font-display">
                              <IconFilm className="h-5 w-5" /> Use in Video generator
                            </Link>
                          )}
                        </div>
                      </>
                    )}
                    {r.ideas.length > 0 && (
                      <ol className="mt-3 space-y-3">
                        {r.ideas.map((text, i) => (
                          <li key={i} className="rounded-xl border border-line p-4">
                            <p className="leading-relaxed"><span className="font-display font-bold text-pink">{i + 1}.</span> {text}</p>
                            <button
                              type="button"
                              onClick={() => {
                                setKind("video");
                                setIdea(text.slice(0, IDEA_MAX));
                              }}
                              className="mt-2 text-sm font-semibold text-brand hover:text-white"
                            >
                              Turn this into a video prompt →
                            </button>
                          </li>
                        ))}
                      </ol>
                    )}
                    {!r.prompt && r.ideas.length === 0 && <p className="mt-3 leading-relaxed">{r.reply}</p>}
                  </article>
                ))}
              </div>
            )}
          </div>
        </ResultsCard>
      }
    />
  );
}
