"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconArrow } from "../Icons";

/** Example ideas, each with the scene it makes (static art, made once). Position keeps the subject in frame. */
export const EXAMPLES = [
  { title: "The pizza surprise", tag: "Comedy", img: "/home/wall/pizza-dragon.webp", pos: "center", prompt: '@Me opens a pizza box and a tiny dragon is sitting on the slice, sneezing little flames. Close-up: "Who ordered extra spicy?!"' },
  { title: "Grandma reviews", tag: "Comedy", img: "/home/wall/grandma-review.webp", pos: "center", prompt: 'Grandma tries an energy drink for the first time, eyes go huge, and she sprints laps around the kitchen. Close-up: "Ten out of ten!"' },
  { title: "Birthday chaos", tag: "Family", img: "/home/wall/birthday-chaos.webp", pos: "center", prompt: "@Me blows out 40 candles on a huge cake, the cake explodes into frosting, and everyone at the party screams and laughs." },
  { title: "Last-second goal", tag: "Sports", img: "/home/wall/winning-goal.webp", pos: "center", prompt: "@Me dribbles past three defenders in a packed stadium, slow-motion kick, the ball hits the net and the crowd roars." },
  { title: "Neon ride", tag: "Adventure", img: "/home/wall/neon-ride.webp", pos: "center", prompt: "@Me races through a neon city at night on a scooter with their dog riding along, lights streaking past." },
  { title: "Space cat", tag: "Pets", img: "/home/wall/space-cat.webp", pos: "center", prompt: "A chubby orange cat floats through a space station, chasing a fish that drifted out of its bowl." },
  { title: "Big night", tag: "Drama", img: "/home/ideas.webp", pos: "48% center", prompt: "Grandma walks on stage at a fancy gala, gasps as the whole crowd stands and cheers her name." },
  { title: "Squad goals", tag: "Trend", img: "/home/hero.webp", pos: "center top", prompt: "@Me and two friends strike a pose on stage as the spotlights hit, then the beat drops and they dance." },
];

function IdeaCard({ e }: { e: (typeof EXAMPLES)[number] }) {
  return (
    <Link
      href={`/video?prompt=${encodeURIComponent(e.prompt)}`}
      className="group relative flex aspect-[3/4] w-[calc((100%-(var(--n)-1)*1rem)/var(--n))] shrink-0 flex-col justify-end overflow-hidden rounded-[28px] border border-white/10 p-5 transition hover:border-pink/40"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static art */}
      <img src={e.img} alt="" loading="lazy" style={{ objectPosition: e.pos }} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
      <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-black/50 px-3 py-1 text-xs font-bold backdrop-blur">{e.tag}</span>
      <div className="relative font-display text-xl font-extrabold md:text-2xl">{e.title}</div>
      <p className="relative mt-1 line-clamp-3 text-sm text-foreground/80">{e.prompt}</p>
      <span className="relative mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-bold text-ink">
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

  return (
    <div className="[--n:1] sm:[--n:2] md:[--n:3] xl:[--n:4]">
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
        <button onClick={() => step(1)} aria-label="Next idea" className="grid h-14 w-14 place-items-center rounded-full border border-brand/40 bg-brand/10 transition hover:border-pink/60"><IconArrow /></button>
      </div>
    </div>
  );
}
