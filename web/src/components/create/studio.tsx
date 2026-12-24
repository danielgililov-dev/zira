"use client";

import { useEffect, useRef, useState } from "react";
import { api, download, type Generation } from "@/lib/client";
import { BRIEF_MOODS, BRIEF_SCENES, BRIEF_SHAPES, type Brief } from "@/lib/brief";
import { AGENT_CREDITS } from "@/lib/plans";
import { Coin, IconCheck, IconChevron, IconDownload, IconPlus, IconSparkle, IconUser, IconX } from "../Icons";
import { useMe } from "../MeProvider";
import { Media, useUpload, type PickedRef } from "./parts";
import { useAgent } from "./useAgent";

/**
 * The studio layout every tool shares: the form on the left (its button pinned to the bottom), results on the right.
 */

export const field = "w-full rounded-2xl border border-line bg-[#0c0c10] px-4 py-3 outline-none transition focus:border-brand/60";
const activeTab = "bg-[#24242c] text-white shadow-[inset_0_0_0_1px_rgba(139,140,248,.5)]";

export function Label({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <span className="font-display font-bold">{children}</span>
      {aside && <span className="text-sm text-muted">{aside}</span>}
    </div>
  );
}

export function ToolShell({ left, right }: { left: React.ReactNode; right: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(380px,460px)_1fr] lg:items-start [&>*]:min-w-0">{left}{right}</div>;
}

/** The left card: header, optional tabs, a scrolling form and a pinned footer. */
export function FormCard({ icon, title, subtitle, top, children, footer }: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  top?: React.ReactNode;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col rounded-[28px] border border-line bg-panel lg:sticky lg:top-4 lg:h-[calc(100dvh-120px)]">
      <div className="px-5 pt-5 md:px-6 md:pt-6">
        <div className="flex items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-brand/40 bg-brand/10 text-brand">{icon}</span>
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight">{title}</h1>
            <p className="text-sm text-muted">{subtitle}</p>
          </div>
        </div>
        {top && <div className="mt-5">{top}</div>}
      </div>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-5 pt-5 md:px-6">{children}</div>
      <div className="border-t border-line px-5 py-4 md:px-6">{footer}</div>
    </section>
  );
}

/** A row of equal buttons, one selected. Used for tabs and small choices. */
export function Pills<T extends string | number>({ options, value, onChange, big = false, cols }: {
  options: { value: T; label: React.ReactNode; note?: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  big?: boolean;
  /** Grid classes to use instead of one row (e.g. two rows on phones). */
  cols?: string;
}) {
  return (
    <div
      className={`grid gap-1 rounded-2xl border border-line bg-[#0c0c10] p-1 ${cols ?? ""}`}
      style={cols ? undefined : { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-xl px-1 font-display font-bold transition ${big ? "py-2.5" : "py-2 text-sm"} ${value === o.value ? activeTab : "text-muted hover:text-white"}`}
        >
          {o.label}
          {o.note !== undefined && <span className="mt-0.5 block text-xs font-semibold text-muted">{o.note}</span>}
        </button>
      ))}
    </div>
  );
}

/** "Settings · 9:16 · Funny": closed by default, opens below. */
export function SettingsSection({ summary, children }: { summary: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // Opening it at the bottom of the form: bring the options into view.
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [open]);
  return (
    <div ref={box} className="border-t border-line pt-4">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between rounded-xl py-1 text-left">
        <span><span className="font-display font-bold">Settings</span> <span className="text-sm text-muted">· {summary}</span></span>
        <IconChevron className={`h-5 w-5 text-muted transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="mt-4 space-y-5">{children}</div>}
    </div>
  );
}

export function Credits({ n }: { n: number }) {
  return <span className="inline-flex items-center gap-1"><Coin className="h-3.5 w-3.5" />{n}</span>;
}

export interface ModelOption<K extends string> {
  key: K;
  label: string;
  note: string;
  badge?: string | null;
  credits?: number; // "from N credits"
}

/** The model menu: the chosen model, and the others in a dropdown. */
export function ModelMenu<K extends string>({ options, value, onChange, icon }: {
  options: ModelOption<K>[];
  value: K;
  onChange: (k: K) => void;
  icon: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const current = options.find((o) => o.key === value) ?? options[0];
  const row = (o: ModelOption<K>) => (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-display font-bold">
          {o.label}
          {o.badge && <span className="whitespace-nowrap rounded-full bg-pink/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-pink">{o.badge}</span>}
        </span>
        <span className="block truncate text-sm text-muted">{o.note}</span>
      </span>
    </>
  );
  return (
    <div ref={box} className="relative">
      <Label>Model</Label>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`${field} flex items-center gap-3 text-left`}>
        {row(current)}
        <IconChevron className={`h-5 w-5 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute inset-x-0 z-40 mt-2 overflow-hidden rounded-2xl border border-line bg-[#15151b] p-1.5 shadow-2xl">
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => {
                onChange(o.key);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${o.key === value ? "bg-brand/10" : "hover:bg-white/5"}`}
            >
              {row(o)}
              {o.credits !== undefined && <span className="shrink-0 text-sm text-muted" title="Cheapest option">from <Credits n={o.credits} /></span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The user's finished creations of one kind, newest first. */
export function useMyCreations(tool: "character" | "image" | "video", reloadKey?: unknown) {
  const { me } = useMe();
  const [items, setItems] = useState<Generation[] | null>(null);
  useEffect(() => {
    if (!me?.signedIn) return;
    api<Generation[]>(`/api/generations?tool=${tool}&status=succeeded`).then(setItems).catch(() => setItems([]));
  }, [me?.signedIn, tool, reloadKey]);
  return items;
}

/** "Use my characters": round chips; tap to add or remove. Adds them as references named after the character. */
export function CharacterChips({ value, onChange, max, maxTotal }: {
  value: PickedRef[];
  onChange: (v: PickedRef[]) => void;
  max: number;
  maxTotal: number;
}) {
  const mine = useMyCreations("character");
  const [note, setNote] = useState<string | null>(null);
  const picked = value.filter((r) => r.kind === "character").length;
  const toggle = (g: Generation) => {
    setNote(null);
    if (value.some((r) => r.refId === g.id)) return onChange(value.filter((r) => r.refId !== g.id));
    if (picked >= max) return setNote(`Up to ${max} characters.`);
    if (value.length >= maxTotal) return setNote(`Up to ${maxTotal} characters and images in total.`);
    const base = g.name?.replace(/[^\w]/g, "") || "Character";
    let name = base;
    for (let i = 2; value.some((r) => r.name === name); i++) name = `${base}${i}`;
    onChange([...value, { refId: g.id, name, thumb: g.output!.url, kind: "character" }]);
  };
  return (
    <div>
      <Label aside={`${picked}/${max}`}>Your characters</Label>
      {mine === null ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : mine.length === 0 ? (
        <a href="/character" className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-muted transition hover:border-brand/60">
          <IconUser className="h-5 w-5" /> No characters yet. Make one, then cast them here.
        </a>
      ) : (
        <div className="flex flex-wrap gap-2">
          {mine.map((g) => {
            const on = value.find((r) => r.refId === g.id);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => toggle(g)}
                className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-sm font-semibold transition ${on ? "border-pink bg-pink/10" : "border-line bg-[#0c0c10] hover:border-white/25"}`}
              >
                {/* Character sheets are 16:9 with the face close-up on the right. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.output!.url} alt="" className="h-8 w-8 rounded-full object-cover object-right" />
                {g.name ?? "Character"}
                {on && <IconCheck className="h-3.5 w-3.5 text-pink" />}
              </button>
            );
          })}
        </div>
      )}
      {note && <p className="mt-2 text-sm text-amber">{note}</p>}
    </div>
  );
}

/** "Reference images": uploads (and images from elsewhere in Zira) used as places, props or style. */
export function ImageRefs({ value, onChange, maxTotal, label = "Reference images" }: {
  value: PickedRef[];
  onChange: (v: PickedRef[]) => void;
  maxTotal: number;
  label?: string;
}) {
  const { upload, uploading, err } = useUpload();
  const file = useRef<HTMLInputElement>(null);
  const images = value.filter((r) => r.kind === "image");
  const full = value.length >= maxTotal;
  const add = async (f: File) => {
    const url = await upload(f);
    if (!url) return;
    let i = 1;
    while (value.some((r) => r.name === `Image${i}`)) i++;
    onChange([...value, { uploadUrl: url, name: `Image${i}`, thumb: url, kind: "image" }]);
  };
  return (
    <div>
      <Label aside={`Optional · ${images.length}/${maxTotal}`}>{label}</Label>
      <div className="flex flex-wrap gap-2">
        {images.map((r) => (
          <div key={r.uploadUrl ?? r.refId} className="group relative h-20 w-20 overflow-hidden rounded-2xl border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.thumb} alt={r.name} className="h-full w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-0.5 text-[11px]">@{r.name}</span>
            <button
              type="button"
              onClick={() => onChange(value.filter((x) => x !== r))}
              aria-label={`Remove ${r.name}`}
              className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/70 hover:bg-black"
            >
              <IconX className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {!full && (
          <button
            type="button"
            onClick={() => file.current?.click()}
            className={`grid place-items-center rounded-2xl border-2 border-dashed border-line text-sm font-semibold text-muted transition hover:border-brand/60 ${images.length ? "h-20 w-20" : "h-20 w-full"}`}
          >
            <span className="flex items-center gap-2">
              <IconPlus className="h-5 w-5" />
              {uploading ? "Uploading…" : images.length ? "" : "Add a place, prop or style picture"}
            </span>
          </button>
        )}
      </div>
      <input
        ref={file}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) add(f);
        }}
      />
      {err && <p className="mt-2 text-sm text-amber">{err}</p>}
    </div>
  );
}

/** The right card: tabs on top, content below. */
export function ResultsCard<T extends string>({ tabs, view, onView, children }: {
  tabs: { value: T; label: string }[];
  view: T;
  onView: (v: T) => void;
  children: React.ReactNode;
}) {
  return (
    <section data-results className="flex min-h-[520px] scroll-mt-4 flex-col rounded-[28px] border border-line bg-panel lg:h-[calc(100dvh-120px)]">
      <div className="flex gap-2 border-b border-line p-4">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => onView(t.value)}
            className={`rounded-xl px-4 py-2 font-display font-bold transition ${view === t.value ? activeTab : "text-muted hover:text-white"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {children}
    </section>
  );
}

/** The newest result (or the one picked from the library) with its actions, a progress bar, or an empty state. */
export function LatestResult({ shown, busy, error, busyTitle, busyText, empty, actions }: {
  shown: Generation | null;
  busy: boolean;
  error: string | null;
  busyTitle: string;
  busyText: string;
  empty: { icon: React.ReactNode; title: string; text: string };
  actions?: (g: Generation) => React.ReactNode;
}) {
  const { me } = useMe();
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-5 md:p-8">
      {busy ? (
        <div className="w-full max-w-md text-center">
          <div className="h-2 overflow-hidden rounded-full bg-line"><div className="progress-shimmer bg-grad h-full w-full" /></div>
          <p className="mt-4 font-display text-lg font-bold">{busyTitle}</p>
          <p className="mt-1 text-sm text-muted">{busyText}</p>
        </div>
      ) : error ? (
        <p className="max-w-md rounded-2xl border border-amber/30 bg-amber/10 p-4 text-amber">{error}</p>
      ) : shown?.status === "succeeded" ? (
        <>
          <div className="flex min-h-0 w-full flex-1 items-center justify-center">
            <Media gen={shown} className="max-h-full w-auto max-w-full object-contain" />
          </div>
          {me?.signedIn && !me.aiLive && <p className="mt-2 text-xs text-muted">Preview mode: real AI generation switches on after approval.</p>}
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => download(shown.output!.url, `zira-${shown.name ?? shown.tool}-${shown.id.slice(0, 8)}`)}
              className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3 font-display font-bold hover:bg-white/10"
            >
              <IconDownload className="h-5 w-5" /> Download
            </button>
            {actions?.(shown)}
          </div>
        </>
      ) : (
        <div className="max-w-sm text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand/10 text-brand">{empty.icon}</div>
          <p className="mt-4 font-display text-xl font-bold">{empty.title}</p>
          <p className="mt-1 text-muted">{empty.text}</p>
        </div>
      )}
    </div>
  );
}

/** A grid of past creations; picking one shows it in the Latest tab. */
export function Library({ items, onPick, emptyText, aspect = "aspect-[3/4]" }: {
  items: Generation[] | null;
  onPick: (g: Generation) => void;
  emptyText: string;
  aspect?: string;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-5">
      {items === null ? (
        <p className="p-4 text-muted">Loading…</p>
      ) : items.length === 0 ? (
        <p className="p-4 text-muted">{emptyText}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {items.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onPick(g)}
              className="group overflow-hidden rounded-2xl border border-line bg-[#0c0c10] text-left transition hover:border-brand/60"
              title={g.prompt}
            >
              {g.output?.kind === "video" ? (
                <video src={g.output.url} muted playsInline preload="metadata" className={`${aspect} w-full bg-black object-cover`} />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={g.output!.url} alt={g.name ?? g.prompt} className={`${aspect} w-full object-cover`} />
              )}
              <div className="truncate px-3 py-2 text-sm text-muted">{g.name ?? g.prompt}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const LENGTHS = [5, 10, 15, 20, 30] as const;
const MOODS = Object.entries(BRIEF_MOODS) as [Brief["mood"], string][];

/**
 * The prompt box with its counter, the Prompt Assistant and an Example button. The assistant opens a small panel
 * (like Mosaa's): type the idea in a few words, pick the length (it changes the video's length too) and the mood,
 * and it writes a full prompt for the picked characters straight into the box.
 */
export function PromptField({ label, value, onChange, max, placeholder, examples, mode, rows = 5, above, names = [], aspect, seconds, lengthRange, onSeconds }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  placeholder: string;
  examples: string[];
  mode: "image" | "video";
  rows?: number;
  above?: React.ReactNode;
  /** The picked characters' names (without @): the assistant writes the story around them. */
  names?: string[];
  aspect?: string;
  /** Video only: the current length, the model's limits and a way to change it. */
  seconds?: number;
  lengthRange?: [number, number];
  onSeconds?: (n: number) => void;
}) {
  const { me } = useMe();
  const { ask, busy, error } = useAgent();
  const [open, setOpen] = useState(false);
  const [idea, setIdea] = useState("");
  const [mood, setMood] = useState<Brief["mood"]>("funny");
  const [places, setPlaces] = useState<Brief["scenes"]>(2);
  const [showSettings, setShowSettings] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const free = !me || !("agentLive" in me) || !me.agentLive;

  // Examples come from a shuffled deck: every one is shown once before any repeats.
  const deck = useRef<number[]>([]);
  const nextExample = () => {
    if (!examples.length) return;
    if (!deck.current.length) deck.current = examples.map((_, i) => i).sort(() => Math.random() - 0.5);
    let i = deck.current.pop()!;
    if (examples[i] === value && deck.current.length) i = deck.current.pop()!;
    onChange((examples[i] ?? examples[0]).slice(0, max));
  };

  const lengths = LENGTHS.filter((n) => !lengthRange || (n >= lengthRange[0] && n <= lengthRange[1]));
  const write = async () => {
    setNote(null);
    const len = seconds ?? 10;
    const nearest = LENGTHS.reduce((a, b) => (Math.abs(b - len) < Math.abs(a - len) ? b : a));
    const shape = (BRIEF_SHAPES as readonly string[]).includes(aspect ?? "") ? (aspect as Brief["shape"]) : "9:16";
    const brief: Brief = { kind: mode, seconds: nearest, shape, mood, scenes: places };
    const text = idea.trim() || value.trim() || "Surprise me with a fun, original story";
    const cast = names.length && !text.includes("@") ? `\n\nStarring my characters: ${names.map((n) => `@${n}`).join(", ")}.` : "";
    const r = await ask(text + cast, mode, [], brief);
    if (r?.prompt) {
      onChange(r.prompt.slice(0, max));
      setOpen(false);
      setNote("Written into the box. Edit anything, or open the assistant again for a different take.");
    }
  };

  return (
    <div>
      <Label aside={`${value.length}/${max}`}>{label}</Label>
      {above}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, max))}
        rows={rows}
        placeholder={placeholder}
        className={`${field} resize-none leading-relaxed`}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => { setOpen((o) => !o); setNote(null); }}
          className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition hover:border-pink/60 ${open ? "border-pink/60 bg-pink/10" : "border-brand/40 bg-brand/10"}`}
        >
          <IconSparkle className="h-4 w-4" /> Prompt Assistant
        </button>
        <button
          type="button"
          onClick={nextExample}
          className="rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-muted transition hover:border-white/25 hover:text-white"
        >
          Example
        </button>
      </div>
      {note && <p className="mt-2 text-sm text-emerald-300/90">{note}</p>}

      {open && (
        <div className="mt-3 rounded-2xl border border-brand/40 bg-gradient-to-b from-brand/10 to-transparent p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-display font-bold"><IconSparkle className="h-4 w-4 text-brand" /> Prompt Assistant</div>
              <div className="mt-0.5 text-xs text-muted">
                {free ? "Free" : <Credits n={AGENT_CREDITS} />} · for your {mode === "video" ? `${seconds ?? 10}s ` : ""}{aspect ?? ""} {mode}
                {names.length > 0 && <> starring {names.map((n) => `@${n}`).join(", ")}</>}
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-muted hover:text-white"><IconX className="h-5 w-5" /></button>
          </div>
          <textarea
            value={idea}
            onChange={(e) => setIdea(e.target.value.slice(0, 400))}
            rows={3}
            placeholder={mode === "video"
              ? `Your idea in a few words, any language. E.g. ${names[0] ? `@${names[0]}` : "he"} sneaks out at 3 a.m. for pizza and gets caught`
              : "Your idea in a few words. E.g. eating ramen in the rain at night"}
            className={`${field} mt-3 resize-none text-sm leading-relaxed`}
          />
          {mode === "video" && onSeconds && lengths.length > 1 && (
            <div className="mt-3">
              <div className="mb-1.5 text-sm font-semibold">Video length</div>
              <Pills options={lengths.map((n) => ({ value: n, label: `${n}s` }))} value={(lengths as number[]).includes(seconds ?? -1) ? (seconds as number) : -1} onChange={(n) => onSeconds(n)} />
            </div>
          )}
          <button type="button" onClick={() => setShowSettings((v) => !v)} className="mt-3 flex w-full items-center justify-between border-t border-line pt-3 text-sm">
            <span><strong>Settings</strong> <span className="text-muted">· {BRIEF_MOODS[mood]}{mode === "video" ? ` · ${places} ${places > 1 ? "places" : "place"}` : ""}</span></span>
            <IconChevron className={`h-4 w-4 text-muted transition ${showSettings ? "rotate-180" : ""}`} />
          </button>
          {showSettings && (
            <div className="mt-3 space-y-3">
              <Pills options={MOODS.map(([k, l]) => ({ value: k, label: l }))} value={mood} onChange={setMood} cols="grid-cols-2 sm:grid-cols-4" />
              {mode === "video" && (
                <Pills options={BRIEF_SCENES.map((n) => ({ value: n, label: `${n} ${n > 1 ? "places" : "place"}` }))} value={places} onChange={setPlaces} />
              )}
            </div>
          )}
          <button type="button" onClick={write} disabled={busy} className="btn-grad mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 font-display font-bold disabled:opacity-60">
            <IconSparkle className="h-4 w-4" /> {busy ? "Writing…" : "Write the prompt"}
          </button>
          {error && <p className="mt-2 text-sm text-amber">{error}</p>}
        </div>
      )}
    </div>
  );
}
