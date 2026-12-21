"use client";

import { useEffect, useRef, useState } from "react";
import { api, download, post, type Generation } from "@/lib/client";
import { PROMPT_MAX } from "@/lib/plans";
import { Coin, IconArrow, IconDownload, IconSparkle, IconUpload } from "../Icons";
import { useMe } from "../MeProvider";

export function ToolHeader({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-4">
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-brand/40 bg-brand/10 text-brand">{icon}</span>
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h1>
        <p className="text-muted md:text-lg">{subtitle}</p>
      </div>
    </div>
  );
}

export function Panel({ title, aside, children }: { title?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-panel p-5 md:p-6">
      {title && (
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold md:text-2xl">{title}</h2>
          {aside && <span className="text-sm text-muted">{aside}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

export interface Preset {
  label: string;
  text: string;
  /** More ideas for the same button: each click shows a different one. */
  more?: string[];
}

/** A random idea from the preset's pool, never the one already in the box. */
function nextIdea(p: Preset, current: string) {
  const pool = [p.text, ...(p.more ?? [])].filter((t) => t !== current);
  return pool[Math.floor(Math.random() * pool.length)] ?? p.text;
}

/** Textarea with a counter, quick presets and a "use example" box (like Tezu's character step). */
export function PromptBox({
  value, onChange, placeholder, presets = [], example, max = PROMPT_MAX, rows = 5,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  presets?: Preset[];
  example?: string;
  max?: number;
  rows?: number;
}) {
  return (
    <div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, max))}
        placeholder={placeholder}
        rows={rows}
        className="w-full resize-none rounded-2xl border border-line bg-[#1f1f26] p-4 text-lg leading-relaxed outline-none transition focus:border-brand/60"
      />
      <div className="mt-1 text-right text-sm text-muted">
        {value.length}/{max}
      </div>
      {presets.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2.5">
          {presets.map((p) => (
            <button
              key={p.label}
              onClick={() => onChange(nextIdea(p, value).slice(0, max))}
              aria-pressed={value === p.text || Boolean(p.more?.includes(value))}
              className="chip flex items-center gap-2 rounded-full px-4 py-2.5 font-semibold transition"
            >
              <IconSparkle className="h-4 w-4" />
              {p.label}
            </button>
          ))}
        </div>
      )}
      {example && (
        <div className="dash-box mt-4 rounded-2xl p-5">
          <div className="text-xs font-bold uppercase tracking-[.18em] text-brand">Example</div>
          <p className="mt-2 text-foreground/90">{example}</p>
          <button onClick={() => onChange(example.slice(0, max))} className="mt-3 flex items-center gap-2 rounded-xl bg-white/[.06] px-4 py-2.5 font-semibold hover:bg-white/10">
            <IconSparkle className="h-4 w-4" />
            Use example
          </button>
        </div>
      )}
    </div>
  );
}

/** One button for every state: signed out, no plan, ready (showing the price), working. */
export function CreateButton({ credits, busy, disabled, onClick, label = "Create" }: {
  credits: number;
  busy: boolean;
  disabled?: boolean;
  onClick: () => void;
  label?: string;
}) {
  const { me, openPlans } = useMe();
  const needsPlan = me?.signedIn && !me.active && !me.owner;
  return (
    <div className="sticky bottom-20 z-30 lg:bottom-4">
      <button
        onClick={needsPlan ? () => openPlans() : onClick}
        disabled={busy || (!needsPlan && disabled)}
        className="btn-grad flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 font-display text-xl disabled:cursor-not-allowed"
      >
        {busy ? (
          <>
            <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-ink/30 border-t-ink" />
            Creating…
          </>
        ) : me && !me.signedIn ? (
          <>Sign in to create <IconArrow /></>
        ) : needsPlan ? (
          <>Choose a plan to create <IconArrow /></>
        ) : (
          <>
            {label}
            <span className="flex items-center gap-1 rounded-full bg-ink/15 px-2.5 py-0.5 text-base">
              <Coin className="h-4 w-4" />
              {credits}
            </span>
          </>
        )}
      </button>
      {needsPlan && <p className="mt-2 text-center text-sm text-muted">Pick a plan to start creating. Plans start at $9/month.</p>}
    </div>
  );
}

export function Media({ gen, className = "" }: { gen: Generation; className?: string }) {
  if (!gen.output) return null;
  return gen.output.kind === "video" ? (
    <video src={gen.output.url} controls playsInline loop className={`w-full rounded-2xl bg-black ${className}`} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- generated files from many hosts
    <img src={gen.output.url} alt={gen.name ?? gen.prompt} className={`w-full rounded-2xl bg-[#1f1f26] ${className}`} />
  );
}

export function ResultPanel({ gen, busy, error, children }: { gen: Generation | null; busy: boolean; error: string | null; children?: React.ReactNode }) {
  const { me } = useMe();
  if (!gen && !busy && !error) return null;
  return (
    <Panel title={busy ? "Creating…" : gen?.status === "succeeded" ? "Ready" : "Result"}>
      {busy && (
        <div className="grid aspect-video place-items-center rounded-2xl bg-[#1f1f26]">
          <div className="w-2/3">
            <div className="h-2 overflow-hidden rounded-full bg-line">
              <div className="progress-shimmer bg-grad h-full w-full" />
            </div>
            {typeof gen?.provider_state?.progress === "string" && (
              <p className="mt-3 text-center font-semibold">{gen.provider_state.progress}</p>
            )}
            <p className="mt-3 text-center text-sm text-muted">
              {gen?.tool === "video" ? "Videos take a few minutes." : "This usually takes under a minute."} You can leave this page; it&apos;ll be in My creations.
            </p>
          </div>
        </div>
      )}
      {error && !busy && <p className="rounded-2xl border border-amber/30 bg-amber/10 p-4 text-amber">{error}</p>}
      {gen?.status === "succeeded" && (
        <>
          <Media gen={gen} />
          {me?.signedIn && !me.aiLive && (
            <p className="mt-2 text-xs text-muted">Preview mode: real AI generation switches on after approval.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={() => download(gen.output!.url, `zira-${gen.tool}-${gen.id.slice(0, 8)}`)}
              className="flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 font-semibold hover:bg-white/10"
            >
              <IconDownload /> Download
            </button>
            {children}
          </div>
        </>
      )}
    </Panel>
  );
}

/** Uploads one picture (png, jpeg or webp, up to 10 MB) and returns its URL. */
export function useUpload() {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const upload = async (f: File): Promise<string | null> => {
    setErr(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const { url } = await api<{ url: string }>("/api/upload", { method: "POST", body: fd });
      return url;
    } catch (e) {
      setErr((e as Error).message);
      return null;
    } finally {
      setUploading(false);
    }
  };
  return { upload, uploading, err };
}

/** Your finished characters and images, for picking references. */
function useMyPictures() {
  const { me } = useMe();
  const [items, setItems] = useState<Generation[] | null>(null);
  useEffect(() => {
    if (!me?.signedIn) return;
    api<Generation[]>("/api/generations?status=succeeded")
      .then((list) => setItems(list.filter((g) => g.output?.kind === "image")))
      .catch(() => setItems([]));
  }, [me?.signedIn]);
  return items;
}

/** Choose what to animate or make talk: one of your characters or images, or an upload. */
export function RefPicker({ value, onChange }: { value: { refId?: string; uploadUrl?: string }; onChange: (v: { refId?: string; uploadUrl?: string }) => void }) {
  const items = useMyPictures();
  const { upload: send, uploading, err } = useUpload();
  const file = useRef<HTMLInputElement>(null);
  const upload = async (f: File) => {
    const url = await send(f);
    if (url) onChange({ uploadUrl: url });
  };

  return (
    <div>
      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
        <button
          onClick={() => file.current?.click()}
          className={`grid h-32 w-24 shrink-0 place-items-center rounded-2xl border-2 border-dashed text-center text-sm font-semibold transition ${
            value.uploadUrl ? "border-pink bg-pink/10" : "border-line hover:border-brand/60"
          }`}
        >
          {value.uploadUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value.uploadUrl} alt="Your upload" className="h-full w-full rounded-2xl object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-muted">
              <IconUpload className="h-6 w-6" />
              {uploading ? "Uploading…" : "Upload"}
            </span>
          )}
        </button>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        {items?.map((g) => (
          <button
            key={g.id}
            onClick={() => onChange({ refId: g.id })}
            className={`relative h-32 w-24 shrink-0 overflow-hidden rounded-2xl border-2 transition ${value.refId === g.id ? "border-pink" : "border-transparent"}`}
            title={g.name ?? g.prompt}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={g.output!.url} alt={g.name ?? g.prompt} className="h-full w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-1 text-xs">{g.name ?? (g.tool === "image" ? "Image" : "Character")}</span>
          </button>
        ))}
      </div>
      {items && items.length === 0 && (
        <p className="mt-2 text-sm text-muted">No characters or images yet: create a character first, or upload a picture.</p>
      )}
      {err && <p className="mt-2 text-sm text-amber">{err}</p>}
    </div>
  );
}

export interface PickedRef {
  /** A character or image from My creations. */
  refId?: string;
  /** A picture uploaded just for this video. */
  uploadUrl?: string;
  /** What the prompt calls it (@Name). Characters use their name, everything else Image1, Image2… */
  name: string;
  thumb: string;
  kind: "character" | "image";
}

/** Pick up to `max` references for a video: your characters (up to `maxCharacters`), your images, or uploads. */
export function MultiRefPicker({ value, onChange, max, maxCharacters }: {
  value: PickedRef[];
  onChange: (v: PickedRef[]) => void;
  max: number;
  maxCharacters: number;
}) {
  const items = useMyPictures();
  const { upload, uploading, err } = useUpload();
  const file = useRef<HTMLInputElement>(null);
  const full = value.length >= max;
  const characters = value.filter((r) => r.kind === "character").length;
  const [note, setNote] = useState<string | null>(null);

  const label = (kind: PickedRef["kind"], name: string | null, list: PickedRef[]) => {
    if (kind === "character" && name) {
      const base = name.replace(/[^\w]/g, "") || "Character";
      let n = base;
      for (let i = 2; list.some((r) => r.name === n); i++) n = `${base}${i}`;
      return n;
    }
    let i = 1;
    while (list.some((r) => r.name === `Image${i}`)) i++;
    return `Image${i}`;
  };

  const toggle = (g: Generation) => {
    setNote(null);
    if (value.some((r) => r.refId === g.id)) return onChange(value.filter((r) => r.refId !== g.id));
    const kind = g.tool === "character" ? "character" : "image";
    if (full) return setNote(`Up to ${max} pictures per video.`);
    if (kind === "character" && characters >= maxCharacters) return setNote(`Up to ${maxCharacters} characters per video.`);
    onChange([...value, { refId: g.id, name: label(kind, g.name, value), thumb: g.output!.url, kind }]);
  };

  const add = async (f: File) => {
    setNote(null);
    const url = await upload(f);
    if (url) onChange([...value, { uploadUrl: url, name: label("image", null, value), thumb: url, kind: "image" }]);
  };

  return (
    <div>
      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
        <button
          onClick={() => (full ? setNote(`Up to ${max} pictures per video.`) : file.current?.click())}
          className="grid h-32 w-24 shrink-0 place-items-center rounded-2xl border-2 border-dashed border-line text-center text-sm font-semibold transition hover:border-brand/60"
        >
          <span className="flex flex-col items-center gap-1 px-1 text-muted">
            <IconUpload className="h-6 w-6" />
            {uploading ? "Uploading…" : "Upload a place or prop"}
          </span>
        </button>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => {
            if (e.target.files?.[0]) add(e.target.files[0]);
            e.target.value = "";
          }}
        />
        {value.filter((r) => r.uploadUrl).map((r) => (
          <button
            key={r.uploadUrl}
            onClick={() => onChange(value.filter((x) => x !== r))}
            className="relative h-32 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-pink"
            title="Remove"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.thumb} alt={r.name} className="h-full w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-1 text-xs">@{r.name}</span>
          </button>
        ))}
        {items?.map((g) => {
          const picked = value.find((r) => r.refId === g.id);
          return (
            <button
              key={g.id}
              onClick={() => toggle(g)}
              className={`relative h-32 w-24 shrink-0 overflow-hidden rounded-2xl border-2 transition ${picked ? "border-pink" : "border-transparent"}`}
              title={g.name ?? g.prompt}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.output!.url} alt={g.name ?? g.prompt} className="h-full w-full object-cover" />
              {picked && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full btn-grad text-xs font-bold">✓</span>}
              <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-1 text-xs">
                {picked ? `@${picked.name}` : g.name ?? (g.tool === "image" ? "Image" : "Character")}
              </span>
            </button>
          );
        })}
      </div>
      {items && items.length === 0 && (
        <p className="mt-2 text-sm text-muted">No characters yet. Make one first, or just describe everything in the prompt.</p>
      )}
      {(note || err) && <p className="mt-2 text-sm text-amber">{note ?? err}</p>}
    </div>
  );
}

export function Segmented<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string; note?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={`rounded-2xl border px-3 py-3 text-left transition ${value === o.value ? "border-brand bg-brand/10" : "border-line bg-[#1f1f26] hover:border-white/20"}`}
        >
          <div className="font-semibold">{o.label}</div>
          {o.note && <div className="text-xs text-muted">{o.note}</div>}
        </button>
      ))}
    </div>
  );
}

export { post };
