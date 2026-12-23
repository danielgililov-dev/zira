"use client";

import Link from "next/link";
import { useState } from "react";
import { IconArrow, IconArrowUp, IconCheck, IconFilm, IconPlus, IconUser } from "../Icons";

/**
 * "How it works": pick one of the sample cast on the left and the right side shows their story prompt and
 * the scene it becomes. Art is static (no AI calls); scenes are paired with the closest-looking character.
 */
const CAST = [
  { key: "leo", name: "Leo", role: "Pizza lover", img: "/bases/teen.webp", scene: "/home/wall/pizza-dragon.webp", story: "opens a pizza box and finds a tiny dragon sitting on his slice", caption: "Who ordered extra spicy? 🐉" },
  { key: "nana", name: "Nana", role: "Fearless", img: "/bases/grandma.webp", scene: "/home/wall/grandma-review.webp", story: "tries an energy drink for the first time and sprints laps around the kitchen", caption: "Grandma rates energy drinks ⚡" },
  { key: "maya", name: "Maya", role: "Night rider", img: "/bases/woman.webp", scene: "/home/wall/neon-ride.webp", story: "races her dog through a neon city on a scooter", caption: "Late-night delivery run 🛵" },
  { key: "sam", name: "Sam", role: "Striker", img: "/bases/man.webp", scene: "/home/wall/winning-goal.webp", story: "scores in the last second and slides across the pitch", caption: "Last-second winner ⚽" },
] as const;

const STEPS = ["Story written", "Animated with sound", "Ready to post"];

function Side({ icon, label, title, text }: { icon: React.ReactNode; label: string; title: string; text: string }) {
  return (
    <div>
      <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-3 text-sm font-semibold">
        <span className="btn-grad grid h-6 w-6 place-items-center rounded-full">{icon}</span>
        {label}
      </span>
      <h3 className="mt-3 font-display text-3xl font-extrabold tracking-tight">{title}</h3>
      <p className="mt-1 text-muted">{text}</p>
    </div>
  );
}

export function CastDemo() {
  const [pick, setPick] = useState<(typeof CAST)[number]["key"]>("leo");
  const c = CAST.find((x) => x.key === pick)!;

  return (
    <div className="mt-14 grid gap-12 lg:grid-cols-2 lg:gap-10">
      {/* Left: the cast */}
      <div>
        <Side icon={<IconUser className="h-3.5 w-3.5" />} label="Characters" title="Create your cast" text="Describe them or start from a photo. They look the same in every scene." />
        <p className="mt-6 text-xs font-bold uppercase tracking-[.2em] text-muted">Pick a character to see their video</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {CAST.map((x) => {
            const on = x.key === pick;
            return (
              <button
                key={x.key}
                type="button"
                onClick={() => setPick(x.key)}
                aria-pressed={on}
                className={`group relative overflow-hidden rounded-3xl text-left transition ${on ? "p-[2px] bg-grad shadow-[0_18px_50px_-18px_rgba(242,96,158,.7)]" : "p-[2px] bg-white/[.06] hover:bg-white/20"}`}
              >
                <span className="relative block overflow-hidden rounded-[22px]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- static art */}
                  <img src={x.img} alt={x.name} className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-4 pb-3 pt-10">
                    <span className="block font-display text-lg font-extrabold">{x.name}</span>
                    <span className="block text-xs text-foreground/70">{x.role}</span>
                  </span>
                  {on && <span className="btn-grad absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full"><IconCheck className="h-4 w-4" /></span>}
                </span>
              </button>
            );
          })}
        </div>
        <Link href="/character" className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 font-display font-bold transition hover:bg-white/10">
          <IconPlus className="h-4 w-4" /> Create your character
        </Link>
      </div>

      {/* Right: their story */}
      <div>
        <Side icon={<IconFilm className="h-3.5 w-3.5" />} label="Video generator" title="Tell your story" text="Type an idea and pick your cast. Zira animates it with voices and sound." />
        <div className="mt-6 rounded-3xl border border-white/10 bg-[#121218] p-4 shadow-[0_0_60px_-30px_rgba(129,131,244,.8)]">
          <p className="min-h-[3.5rem] text-lg leading-relaxed">
            <span className="mr-1.5 inline-flex translate-y-1 items-center gap-1.5 rounded-full bg-white/10 py-0.5 pl-0.5 pr-2.5 align-baseline">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.img} alt="" className="h-6 w-6 rounded-full object-cover object-top" />
              <span className="text-gradient font-bold">@{c.name}</span>
            </span>
            {c.story}
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
            <span className="text-sm text-muted">10 s · 9:16 · voices and sound</span>
            <Link href="/video" aria-label="Make this video" className="btn-grad grid h-9 w-9 place-items-center rounded-full"><IconArrowUp className="h-4 w-4" /></Link>
          </div>
        </div>

        <div className="relative mx-auto mt-8 w-[230px] sm:w-[250px]">
          <div className="pointer-events-none absolute -inset-10 rounded-full bg-[#f2609e]/20 blur-[60px]" />
          <div key={c.key} className="relative overflow-hidden rounded-[34px] border-[5px] border-[#24242c] bg-black shadow-2xl">
            <div className="absolute left-1/2 top-2 z-10 h-1 w-14 -translate-x-1/2 rounded-full bg-white/50" />
            <div className="aspect-[9/16] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.scene} alt={`${c.name}'s video`} className="kb h-full w-full object-cover" />
            </div>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-4 pb-4 pt-12">
              <div className="text-sm font-bold">@your.channel</div>
              <div className="text-xs text-foreground/80">{c.caption}</div>
            </div>
          </div>
          {/* Progress badges around the phone, re-played for each character */}
          {STEPS.map((s, i) => (
            <span
              key={`${c.key}-${s}`}
              className={`pop-in absolute flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/10 bg-[#16161c]/95 px-3 py-1.5 text-xs font-bold shadow-lg backdrop-blur ${
                i === 0 ? "-left-12 top-[18%] sm:-left-[74px]" : i === 1 ? "-right-14 top-[46%] sm:-right-[92px]" : "-left-14 top-[72%] sm:-left-[80px]"
              }`}
              style={{ animationDelay: `${0.25 + i * 0.45}s` }}
            >
              <span className="grid h-4 w-4 place-items-center rounded-full bg-emerald-500"><IconCheck className="h-3 w-3" /></span>
              {s}
            </span>
          ))}
        </div>
        <div className="mt-8 flex justify-center">
          <Link href="/video" className="btn-grad flex items-center gap-2 rounded-full px-7 py-3.5 font-display text-lg shadow-[0_10px_40px_-8px_rgba(242,96,158,.6)]">
            Start creating <IconArrow />
          </Link>
        </div>
      </div>
    </div>
  );
}
