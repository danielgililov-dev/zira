"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, download, type Generation } from "@/lib/client";
import { AGES, CHARACTER_BASES, type Age, type CharacterBase } from "@/lib/ai/prompts";
import { CHARACTER_CREDITS, PROMPT_MAX } from "@/lib/plans";
import { IconCheck, IconChevron, IconDownload, IconFilm, IconUpload, IconUser } from "../Icons";
import { useMe } from "../MeProvider";
import { CreateButton, Media, useUpload } from "./parts";
import { Turnaround } from "./Turnaround";
import { useGenerate } from "./useGenerate";

export const CHARACTER_PRESETS = [
  { label: "Barber", text: "Curly dark hair, a white T-shirt, a gold chain and a confident smile." },
  { label: "Chef", text: "A neat beard, a white chef jacket with rolled sleeves and a tea towel on the shoulder." },
  { label: "Skater", text: "Messy blonde hair, an oversized hoodie, baggy jeans and scuffed sneakers." },
];

type Source = "describe" | "photo";
type View = "latest" | "mine";

const field = "w-full rounded-2xl border border-line bg-[#0c0c10] px-4 py-3 outline-none transition focus:border-brand/60";

function Label({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <span className="font-display font-bold">{children}</span>
      {aside && <span className="text-sm text-muted">{aside}</span>}
    </div>
  );
}

/** The user's finished characters, newest first. */
function useMyCharacters(reloadKey: unknown) {
  const { me } = useMe();
  const [items, setItems] = useState<Generation[] | null>(null);
  useEffect(() => {
    if (!me?.signedIn) return;
    api<Generation[]>("/api/generations?tool=character&status=succeeded").then(setItems).catch(() => setItems([]));
  }, [me?.signedIn, reloadKey]);
  return items;
}

export function CharacterTool({ fromPhoto = false }: { fromPhoto?: boolean }) {
  const { me } = useMe();
  const [source, setSource] = useState<Source>(fromPhoto ? "photo" : "describe");
  const [base, setBase] = useState<CharacterBase>("boy");
  const [age, setAge] = useState<Age>("auto");
  const [settings, setSettings] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [view, setView] = useState<View>("latest");
  const [picked, setPicked] = useState<Generation | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { upload: send, uploading, err: upErr } = useUpload();
  const { gen, busy, error, run } = useGenerate("character");
  const mine = useMyCharacters(gen?.status);

  const ready = source === "photo" ? Boolean(photo) && consent : Boolean(desc.trim());
  const hint = source === "photo"
    ? !photo ? "Upload a photo to continue" : !consent ? "Tick the permission box to continue" : null
    : !desc.trim() ? "Describe your character to continue" : null;

  const create = () => {
    setPicked(null);
    setView("latest");
    run(
      source === "photo"
        ? { tool: "character", prompt: desc, name, params: { source, age, uploadUrl: photo, consent } }
        : { tool: "character", prompt: desc, name, params: { source, base, age } },
    );
  };

  const upload = async (f: File) => {
    const url = await send(f);
    if (url) setPhoto(url);
  };

  // What the big preview shows: a picked character, else the one being made, else the newest one.
  const shown = picked ?? (gen ? gen : mine?.[0] ?? null);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(380px,460px)_1fr] lg:items-start">
      {/* Left: the form, with the Generate button pinned to the bottom of the card. */}
      <section className="flex flex-col rounded-[28px] border border-line bg-panel lg:sticky lg:top-4 lg:h-[calc(100dvh-120px)]">
        <div className="px-5 pt-5 md:px-6 md:pt-6">
          <div className="flex items-center gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-brand/40 bg-brand/10 text-brand"><IconUser className="h-6 w-6" /></span>
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight">Characters</h1>
              <p className="text-sm text-muted">Create them once, then cast them in any video.</p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl border border-line bg-[#0c0c10] p-1">
            {(["describe", "photo"] as Source[]).map((s) => (
              <button
                key={s}
                onClick={() => setSource(s)}
                className={`rounded-xl py-2.5 font-display font-bold transition ${source === s ? "bg-[#24242c] text-white shadow-[inset_0_0_0_1px_rgba(139,140,248,.5)]" : "text-muted hover:text-white"}`}
              >
                {s === "describe" ? "Describe" : "From a photo"}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-5 pt-5 md:px-6">
          {source === "describe" ? (
            <div>
              <Label>Start from</Label>
              <div className="grid grid-cols-4 gap-2">
                {(Object.keys(CHARACTER_BASES) as CharacterBase[]).map((b) => (
                  <button
                    key={b}
                    onClick={() => setBase(b)}
                    className={`relative overflow-hidden rounded-2xl border-2 transition ${base === b ? "border-brand glow" : "border-transparent hover:border-white/20"}`}
                  >
                    <div className="aspect-[3/4]">
                      {b === "any" ? (
                        <Turnaround kind={b} />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element -- static art from /public
                        <img src={`/bases/${b}.webp`} alt="" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2 pb-1.5 pt-5 text-left font-display text-sm font-bold">{CHARACTER_BASES[b].label}</span>
                    {base === b && (
                      <span className="btn-grad absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full"><IconCheck className="h-3 w-3" /></span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <Label aside="Clear and front-facing works best">Your photo</Label>
              <button
                onClick={() => file.current?.click()}
                className={`relative grid w-full place-items-center overflow-hidden rounded-2xl border-2 ${photo ? "h-72 bg-ink" : "h-48"} border-dashed transition ${photo ? "border-pink/70" : "border-line hover:border-brand/60"}`}
              >
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt="Your photo" className="absolute inset-0 h-full w-full object-contain p-2" />
                ) : (
                  <span className="flex flex-col items-center gap-2 text-sm font-semibold text-muted">
                    <IconUpload className="h-7 w-7" />
                    {uploading ? "Uploading…" : "Upload a photo"}
                  </span>
                )}
              </button>
              <input
                ref={file}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) upload(f);
                }}
              />
              {upErr && <p className="mt-2 text-sm text-amber">{upErr}</p>}
              <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-[#0c0c10] p-3.5 text-sm">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#8183f4]" />
                <span>This is me, or I have this person&apos;s permission (a parent&apos;s, if they&apos;re under 18). It&apos;s not a celebrity or public figure.</span>
              </label>
            </div>
          )}

          <div>
            <Label aside={`${desc.length}/${PROMPT_MAX}`}>{source === "photo" ? "Any changes?" : "Describe the look"}</Label>
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value.slice(0, PROMPT_MAX))}
              rows={4}
              placeholder={source === "photo" ? "Optional: keep my look, but give me a red hoodie…" : "Curly red hair, a yellow raincoat, freckles and a big grin…"}
              className={`${field} resize-none leading-relaxed`}
            />
          </div>

          <div>
            <Label aside="Optional">Name</Label>
            <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="Nate (then use @Nate in videos)" className={field} />
          </div>

          <div className="border-t border-line pt-4">
              <button onClick={() => setSettings((v) => !v)} className="flex w-full items-center justify-between rounded-xl py-1 text-left">
                <span><span className="font-display font-bold">Settings</span> <span className="text-sm text-muted">· Age: {AGES[age].label}</span></span>
                <IconChevron className={`h-5 w-5 text-muted transition ${settings ? "rotate-180" : ""}`} />
              </button>
              {settings && (
                <div className="mt-4">
                  <Label>Age range</Label>
                  <div className="relative">
                    <select value={age} onChange={(e) => setAge(e.target.value as Age)} className={`${field} appearance-none pr-11`}>
                    {(Object.keys(AGES) as Age[]).map((a) => (
                      <option key={a} value={a}>{AGES[a].label}</option>
                    ))}
                  </select>
                    <IconChevron className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
                  </div>
                </div>
              )}
          </div>
        </div>

        <div className="border-t border-line px-5 py-4 md:px-6">
          <CreateButton credits={CHARACTER_CREDITS} busy={busy} disabled={!ready} label="Generate character" onClick={create} />
          {hint && me?.signedIn && (me.active || me.owner) && <p className="mt-2 text-center text-sm text-muted">{hint}</p>}
        </div>
      </section>

      {/* Right: the latest character, or the user's library. */}
      <section data-results className="flex min-h-[520px] scroll-mt-4 flex-col rounded-[28px] border border-line bg-panel lg:h-[calc(100dvh-120px)]">
        <div className="flex gap-2 border-b border-line p-4">
          {(["latest", "mine"] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`rounded-xl px-4 py-2 font-display font-bold transition ${view === v ? "bg-[#24242c] text-white shadow-[inset_0_0_0_1px_rgba(139,140,248,.5)]" : "text-muted hover:text-white"}`}
            >
              {v === "latest" ? "Latest" : `My characters${mine?.length ? ` · ${mine.length}` : ""}`}
            </button>
          ))}
        </div>

        {view === "latest" ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-5 md:p-8">
            {busy ? (
              <div className="w-full max-w-md text-center">
                <div className="h-2 overflow-hidden rounded-full bg-line"><div className="progress-shimmer bg-grad h-full w-full" /></div>
                <p className="mt-4 font-display text-lg font-bold">Drawing your character…</p>
                <p className="mt-1 text-sm text-muted">Usually under a minute. You can leave this page.</p>
              </div>
            ) : error ? (
              <p className="max-w-md rounded-2xl border border-amber/30 bg-amber/10 p-4 text-amber">{error}</p>
            ) : shown?.status === "succeeded" ? (
              <>
                <div className="flex min-h-0 w-full flex-1 items-center justify-center">
                  <Media gen={shown} className="max-h-full w-auto max-w-full object-contain" />
                </div>
                {shown.name && <p className="mt-3 font-display text-lg font-bold">{shown.name}</p>}
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  <button onClick={() => download(shown.output!.url, `zira-${shown.name ?? "character"}`)} className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3 font-display font-bold hover:bg-white/10">
                    <IconDownload className="h-5 w-5" /> Download
                  </button>
                  <Link href={`/video?ref=${shown.id}`} className="btn-grad flex items-center gap-2 rounded-full px-6 py-3 font-display">
                    <IconFilm className="h-5 w-5" /> Use in video
                  </Link>
                </div>
              </>
            ) : (
              <div className="max-w-sm text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand/10 text-brand"><IconUser className="h-8 w-8" /></div>
                <p className="mt-4 font-display text-xl font-bold">Your character shows up here</p>
                <p className="mt-1 text-muted">You get one sheet with every angle plus a face close-up, so they look the same in every video.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-5">
            {mine === null ? (
              <p className="p-4 text-muted">Loading…</p>
            ) : mine.length === 0 ? (
              <p className="p-4 text-muted">No characters yet. Make your first one on the left.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {mine.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setPicked(c);
                      setView("latest");
                    }}
                    className="group overflow-hidden rounded-2xl border border-line bg-[#0c0c10] text-left transition hover:border-brand/60"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.output!.url} alt={c.name ?? "Character"} className="aspect-[16/10] w-full object-cover" />
                    <div className="truncate px-3 py-2 font-semibold">{c.name ?? "Character"}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
