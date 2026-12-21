"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconArrow, IconPlay } from "../Icons";

/** Example ideas. Swap in real Zira-made videos once generation is live (put files in public/examples). */
export const EXAMPLES = [
  { title: "The pizza surprise", tag: "Comedy", prompt: '@Me opens a pizza box, freezes, and their jaw drops. Close-up: "Who ate my pizza?!" Cut to the dog licking its lips.', h: 15 },
  { title: "Grandma reviews", tag: "Comedy", prompt: 'Grandma tries an energy drink for the first time, eyes go huge, and she sprints laps around the kitchen. Close-up: "Ten out of ten!"', h: 270 },
  { title: "Birthday chaos", tag: "Family", prompt: "@Me blows out 40 candles on a huge cake, the smoke alarm goes off, and everyone at the party screams and laughs.", h: 330 },
  { title: "Last-second goal", tag: "Sports", prompt: "@Me dribbles past three defenders in a packed stadium, slow-motion kick, the ball hits the net and the crowd roars.", h: 120 },
  { title: "First supercar", tag: "Dream", prompt: 'A skater sees a green supercar get a foam car wash, then the owner tosses him the keys. Close-up: "Wait... for real?!"', h: 140 },
  { title: "Teacher caught me", tag: "School", prompt: '@Me is secretly eating chips in class. The teacher slowly turns around. Close-up: "Is that... a crunch I heard?"', h: 40 },
  { title: "Podcast cold open", tag: "Talk", prompt: "Two characters argue about pineapple on pizza in a neon podcast studio until one throws a slice at the mic.", h: 200 },
  { title: "Glow-up", tag: "Trend", prompt: "@Me walks into school in an old hoodie, spins, and the outfit transforms into a sparkling designer look as everyone gasps.", h: 300 },
];

function IdeaCard({ e }: { e: (typeof EXAMPLES)[number] }) {
  return (
    <Link
      href={`/video?prompt=${encodeURIComponent(e.prompt)}`}
      className="group relative flex aspect-[3/4] w-[calc((100%-(var(--n)-1)*1rem)/var(--n))] shrink-0 flex-col justify-end overflow-hidden rounded-[28px] border border-white/10 p-5 transition hover:border-pink/40"
      style={{ background: `radial-gradient(120% 80% at 30% 15%, hsl(${e.h} 70% 55% / .8), hsl(${(e.h + 60) % 360} 60% 16%) 72%)` }}
    >
      <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-black/50 px-3 py-1 text-xs font-bold backdrop-blur">{e.tag}</span>
      <div className="font-display text-xl font-extrabold md:text-2xl">{e.title}</div>
      <p className="mt-1 line-clamp-3 text-sm text-foreground/75">{e.prompt}</p>
      <span className="mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-bold text-ink">
        Use this idea <IconArrow className="h-4 w-4 transition group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

/**
 * The Story ideas page: 4 ideas in view (fewer on small screens), arrows step one at a time and loop through all of
 * them. The list is drawn three times; after sliding into a copy, it jumps back to the middle one without animating.
 */
export function IdeaCarousel() {
  const n = EXAMPLES.length;
  const [index, setIndex] = useState(n);
  const [animate, setAnimate] = useState(true);
  const step = (d: number) => {
    setAnimate(true);
    setIndex((i) => i + d);
  };
  const settle = () => {
    if (index < n || index >= 2 * n) {
      setAnimate(false);
      setIndex((i) => ((i % n) + n) % n + n);
    }
  };
  useEffect(() => {
    if (animate) return;
    const id = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(id);
  }, [animate]);
  const current = index % n;

  return (
    <div className="[--n:2] md:[--n:3] xl:[--n:4]">
      <div className="overflow-hidden">
        <div
          onTransitionEnd={settle}
          className={`flex gap-4 ${animate ? "transition-transform duration-500 ease-out" : ""}`}
          style={{ transform: `translateX(calc(-${index} * ((100% - (var(--n) - 1) * 1rem) / var(--n) + 1rem)))` }}
        >
          {[...EXAMPLES, ...EXAMPLES, ...EXAMPLES].map((e, i) => <IdeaCard key={i} e={e} />)}
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between">
        <button onClick={() => step(-1)} aria-label="Previous idea" className="grid h-14 w-14 rotate-180 place-items-center rounded-full border border-brand/40 bg-brand/10 transition hover:border-pink/60"><IconArrow /></button>
        <div className="flex gap-2">
          {EXAMPLES.map((e, i) => (
            <button
              key={e.title}
              onClick={() => { setAnimate(true); setIndex(n + i); }}
              aria-label={e.title}
              className={`h-2 rounded-full transition-all ${i === current ? "btn-grad w-7" : "w-2 bg-white/20"}`}
            />
          ))}
        </div>
        <button onClick={() => step(1)} aria-label="Next idea" className="grid h-14 w-14 place-items-center rounded-full border border-brand/40 bg-brand/10 transition hover:border-pink/60"><IconArrow /></button>
      </div>
    </div>
  );
}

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
