"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Generation } from "@/lib/client";
import { AGENT_CREDITS, CHARACTER_CREDITS } from "@/lib/plans";
import { IconArrow, IconPlay, IconPlus } from "../Icons";
import { useMe } from "../MeProvider";
import { FirstRunBanner } from "./CreateHub";
import { CartoonFace, FACES } from "./CartoonFace";

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="inline-block rounded-full border border-pink/50 bg-pink/15 px-3 py-1 text-xs font-bold text-pink">{children}</span>;
}

function Card({ href, badge, title, text, cta, art, big = false }: {
  href: string; badge?: string; title: React.ReactNode; text: string; cta: string; art: React.ReactNode; big?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`group relative isolate flex flex-col justify-end overflow-hidden rounded-[28px] border border-white/10 bg-[#16161d] transition hover:-translate-y-0.5 hover:border-pink/40 hover:shadow-[0_24px_60px_-24px_rgba(242,96,158,.55)] ${
        big ? "min-h-[460px] p-7 md:p-8 lg:row-span-2" : "min-h-[300px] p-6"
      }`}
    >
      <div className="absolute inset-0 -z-10">{art}</div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0c0c10] via-[#0c0c10]/70 to-transparent" />
      {badge && <div className="mb-3"><Badge>{badge}</Badge></div>}
      <div className={`font-display font-extrabold leading-[.95] tracking-tight ${big ? "text-5xl md:text-6xl" : "text-3xl"}`}>{title}</div>
      <p className={`mt-3 max-w-sm text-foreground/70 ${big ? "text-lg" : ""}`}>{text}</p>
      <span className="mt-4 flex items-center gap-2 font-semibold">
        {cta} <IconArrow className="h-5 w-5 transition group-hover:translate-x-1" />
      </span>
    </Link>
  );
}

const Rings = () => (
  <svg viewBox="0 0 400 260" className="h-full w-full" preserveAspectRatio="xMaxYMin slice" aria-hidden>
    {Array.from({ length: 9 }, (_, i) => (
      <circle key={i} cx="330" cy="70" r={18 + i * 26} fill="none" stroke={i % 2 ? "#f2609e" : "#8183f4"} strokeOpacity={0.55 - i * 0.05} strokeWidth="1.5" />
    ))}
  </svg>
);

/** Photo → cartoon. */
const PhotoToCartoon = () => (
  <div className="mesh flex h-full items-start justify-end gap-2 p-5">
    <div className="relative mt-4 h-20 w-14 rotate-[-6deg] overflow-hidden rounded-xl border-4 border-white/90 bg-[linear-gradient(160deg,#7a6a60,#2f2a28)] shadow-2xl">
      <div className="absolute left-1/2 top-3 h-7 w-7 -translate-x-1/2 rounded-full bg-[#c9a48a]" />
      <div className="absolute bottom-0 left-1/2 h-7 w-12 -translate-x-1/2 rounded-t-full bg-[#3a4a5e]" />
    </div>
    <IconArrow className="mt-10 h-6 w-6 text-pink" />
    <div className="h-32 w-24 rotate-[4deg] overflow-hidden rounded-2xl border border-white/15 shadow-2xl">
      <CartoonFace look={FACES[4]} className="h-full w-full" />
    </div>
  </div>
);

const Fan = ({ faces }: { faces: number[] }) => (
  <div className="flex h-full items-start justify-end gap-0 pr-6 pt-5">
    {faces.map((f, i) => (
      <div
        key={f}
        className="-ml-6 h-32 w-24 overflow-hidden rounded-2xl border border-white/15 shadow-2xl first:ml-0"
        style={{ transform: `rotate(${(i - (faces.length - 1) / 2) * 8}deg) translateY(${Math.abs(i - 1) * 10}px)` }}
      >
        <CartoonFace look={FACES[f]} className="h-full w-full" />
      </div>
    ))}
  </div>
);

function useMine(tool: string) {
  const { me } = useMe();
  const [items, setItems] = useState<Generation[] | null>(null);
  useEffect(() => {
    if (!me?.signedIn) return;
    api<Generation[]>(`/api/generations?tool=${tool}&status=succeeded`).then(setItems).catch(() => setItems([]));
  }, [me?.signedIn, tool]);
  return items;
}

export function Studio() {
  const { me } = useMe();
  const characters = useMine("character");
  const videos = useMine("video");

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-32 pt-8 md:px-8 lg:pt-2">
      <FirstRunBanner />
      <div className="text-sm font-bold uppercase tracking-[.25em] text-brand">Studio</div>
      <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight md:text-6xl">
        {me?.signedIn ? <>Welcome <span className="text-gradient">back</span></> : <>Welcome to <span className="text-gradient">Zira</span></>}
      </h1>

      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr]">
        <Card
          big
          href="/video"
          badge="Video generator"
          title={<>Make a <span className="text-gradient italic">viral</span><br />cartoon</>}
          text="Character → prompt → video. Voices, lip-sync and sound included."
          cta="Open Video generator"
          art={
            <div className="grid h-full grid-cols-3">
              {[0, 1, 2].map((f) => <CartoonFace key={f} look={FACES[f]} className="h-full w-full" />)}
            </div>
          }
        />
        <Card
          href="/prompt"
          badge={`${AGENT_CREDITS} credits`}
          title="Prompt Assistant"
          text="Your idea in any language → a ready prompt, or three story ideas."
          cta="Write a prompt"
          art={<div className="h-full bg-[radial-gradient(80%_80%_at_85%_20%,rgba(129,131,244,.25),transparent_70%)]"><Rings /></div>}
        />
        <Card
          href="/character?from=photo"
          badge="New"
          title="Make yourself a cartoon"
          text="Upload a photo and get your cartoon self from every angle."
          cta="Upload a photo"
          art={<PhotoToCartoon />}
        />
        <Card
          href="/explore"
          title="Story ideas"
          text="Proven viral stories. Swap in your characters."
          cta="Browse ideas"
          art={<Fan faces={[3, 1, 2]} />}
        />
        <Card
          href="/image"
          title="Create image"
          text="Places, props, covers and first frames."
          cta="Make an image"
          art={<div className="h-full opacity-90"><CartoonFace look={FACES[3]} className="h-full w-full" /></div>}
        />
      </div>

      <section className="mt-12">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-2xl font-extrabold md:text-3xl">Your characters</h2>
          <Link href="/character" className="text-sm font-semibold text-muted hover:text-white">New character · {CHARACTER_CREDITS} credits</Link>
        </div>
        <div className="no-scrollbar mt-4 flex gap-4 overflow-x-auto pb-1">
          <Link href="/character" className="grid h-48 w-36 shrink-0 place-items-center rounded-3xl border-2 border-dashed border-line text-muted transition hover:border-brand/60 hover:text-white">
            <span className="flex flex-col items-center gap-2 font-semibold"><IconPlus className="h-7 w-7" /> New</span>
          </Link>
          {characters?.map((c) => (
            <Link key={c.id} href={`/video?ref=${c.id}`} className="group relative h-48 w-36 shrink-0 overflow-hidden rounded-3xl border border-white/10" title={`Make a video with ${c.name ?? "this character"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.output!.url} alt={c.name ?? "Character"} className="h-full w-full object-cover transition group-hover:scale-105" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3 pt-8 font-semibold">{c.name ?? "Character"}</span>
            </Link>
          ))}
          {characters?.length === 0 && (
            <p className="self-center text-muted">Make your first character: describe one, or turn yourself into a cartoon.</p>
          )}
          {!me?.signedIn && <p className="self-center text-muted"><Link href="/login" className="underline">Sign in</Link> to see your characters.</p>}
        </div>
      </section>

      {videos && videos.length > 0 && (
        <section className="mt-12">
          <div className="flex items-end justify-between">
            <h2 className="font-display text-2xl font-extrabold md:text-3xl">Recent videos</h2>
            <Link href="/creations" className="text-sm font-semibold text-muted hover:text-white">See all</Link>
          </div>
          <div className="no-scrollbar mt-4 flex gap-4 overflow-x-auto pb-1">
            {videos.slice(0, 8).map((v) => (
              <Link key={v.id} href="/creations" className="relative h-64 w-36 shrink-0 overflow-hidden rounded-3xl border border-white/10 bg-black">
                <video src={v.output!.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                <span className="absolute left-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-black/60"><IconPlay className="h-4 w-4" /></span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
