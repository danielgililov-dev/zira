"use client";

import { useState } from "react";
import { api, post, type Generation, videoPreview } from "@/lib/client";
import { PROMPT_MAX } from "@/lib/plans";
import { Coin, IconArrow, IconSparkle } from "../Icons";
import { useMe } from "../MeProvider";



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
    <video src={videoPreview(gen.output.url)} controls playsInline loop preload="metadata" className={`w-full rounded-2xl bg-black ${className}`} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- generated files from many hosts
    <img src={gen.output.url} alt={gen.name ?? gen.prompt} className={`w-full rounded-2xl bg-[#1f1f26] ${className}`} />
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



export { post };
