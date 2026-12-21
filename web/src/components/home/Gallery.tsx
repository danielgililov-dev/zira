"use client";

import Link from "next/link";
import { useRef } from "react";
import { IconArrow, IconPlay } from "../Icons";

/** Example ideas. Swap in real Zira-made videos once generation is live (put files in public/examples). */
const EXAMPLES = [
  { title: "The pizza surprise", prompt: '@Me opens a pizza box, freezes, and their jaw drops. Close-up: "Who ate my pizza?!"', h: 15 },
  { title: "Birthday chaos", prompt: "A chef blows out 40 candles and sets off the smoke alarm", h: 330 },
  { title: "First supercar", prompt: "A skater sees a green supercar get a foam car wash, then grins", h: 140 },
  { title: "Grandma reviews", prompt: "Grandma tries an energy drink for the first time and reviews it", h: 270 },
  { title: "Podcast cold open", prompt: "Two characters argue about pineapple pizza in a neon studio", h: 200 },
];

export function Gallery() {
  const row = useRef<HTMLDivElement>(null);
  const scroll = (d: number) => row.current?.scrollBy({ left: d * 320, behavior: "smooth" });
  return (
    <div>
      <div ref={row} className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4">
        {EXAMPLES.map((e) => (
          <Link
            key={e.title}
            href={`/video?prompt=${encodeURIComponent(e.prompt)}`}
            className="relative aspect-[9/14] w-64 shrink-0 snap-start overflow-hidden rounded-3xl border border-white/10"
            style={{ background: `radial-gradient(120% 80% at 30% 20%, hsl(${e.h} 70% 55% / .85), hsl(${(e.h + 60) % 360} 60% 20%) 70%)` }}
          >
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-16">
              <div className="font-display text-xl font-extrabold">{e.title}</div>
              <p className="mt-1 text-sm text-foreground/75">{e.prompt}</p>
              <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold"><IconPlay className="h-3.5 w-3.5" /> Use this idea</span>
            </div>
          </Link>
        ))}
      </div>
      <div className="mt-5 flex justify-between">
        <button onClick={() => scroll(-1)} aria-label="Previous" className="grid h-12 w-12 rotate-180 place-items-center rounded-full border border-brand/40 bg-brand/10"><IconArrow /></button>
        <button onClick={() => scroll(1)} aria-label="Next" className="grid h-12 w-12 place-items-center rounded-full border border-brand/40 bg-brand/10"><IconArrow /></button>
      </div>
    </div>
  );
}
