"use client";

import { EXAMPLES } from "@/lib/ideas";
import Link from "next/link";
import { useEffect, useState } from "react";
import { IconArrow } from "../Icons";

function IdeaCard({ e }: { e: (typeof EXAMPLES)[number] }) {
  return (
    <Link
      href={`/video?prompt=${encodeURIComponent(e.full)}`}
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
