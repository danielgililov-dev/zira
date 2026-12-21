import Link from "next/link";
import { Footer } from "@/components/Footer";
import { IdeaCarousel } from "@/components/home/Gallery";
import { IconArrow } from "@/components/Icons";

export const metadata = { title: "Story ideas — Zira" };

/** "How to go viral": one tip each, with a weak and a strong prompt. "Try it" opens the video generator with the strong one. */
const TIPS = [
  {
    n: "01", title: "Hook in the first second",
    tip: "Start mid-action. The first second decides if people keep watching.",
    weak: "@Me is in the kitchen making breakfast.",
    strong: "@Me flips a pancake so high it sticks to the ceiling, then slowly looks up in horror.",
  },
  {
    n: "02", title: "Put dialogue in quotes",
    tip: "Quoted lines are spoken out loud, with lip-sync. One punchy line beats a speech.",
    weak: "@Me tells his friend the pizza is gone.",
    strong: '@Me stares into the empty pizza box. Close-up: "Who. Ate. My. Pizza?!"',
  },
  {
    n: "03", title: "Close-ups for the funny faces",
    tip: "Reactions are the joke. Ask for a close-up on the face that matters.",
    weak: "Grandma tastes the hot sauce.",
    strong: "Grandma tastes the hot sauce. Extreme close-up: her eyes water, her face turns bright red, steam shoots out of her ears.",
  },
  {
    n: "04", title: "End on a twist",
    tip: "The last beat gets the replay. Flip the expectation at the end.",
    weak: "@Me trains hard and wins the race.",
    strong: "@Me trains for months, wins the race, lifts the trophy... and a toddler walks past carrying a bigger one.",
  },
  {
    n: "05", title: "10–15 seconds is the sweet spot",
    tip: "Short videos get watched to the end and replayed. Aim for 2–3 quick shots.",
    weak: "A long day at school, from waking up to going to bed.",
    strong: "Shot 1: the alarm rings. Shot 2: @Me sprints to the bus in pajamas. Shot 3: the whole bus bursts out laughing.",
  },
  {
    n: "06", title: "@mention your cast",
    tip: "Use @Name so the AI keeps every character looking like your character sheet.",
    weak: "A boy and his grandma bake cookies.",
    strong: '@Me and @Grandma bake cookies; the mixer explodes flour everywhere. @Grandma, deadpan: "Again?"',
  },
];

export default function ExplorePage() {
  return (
    <>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-32 pt-8 md:px-8 lg:pt-2">
        <div className="text-sm font-bold uppercase tracking-[.25em] text-brand">Templates</div>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight md:text-6xl">Story <span className="text-gradient">ideas</span></h1>
        <p className="mb-8 mt-3 text-lg text-muted">Proven viral stories. Tap one, then swap in your characters with @mentions.</p>
        <IdeaCarousel />
        <div className="mesh mt-14 rounded-3xl border border-white/10 p-7 md:p-10">
          <h2 className="font-display text-4xl font-extrabold leading-tight md:text-5xl">HOW TO<br /><span className="text-gradient">GO VIRAL</span></h2>
          <p className="mt-4 max-w-xl text-lg text-foreground/80">Six tricks that turn an okay prompt into a video people replay. Tap one to try the strong version.</p>
          <div className="mt-8 grid gap-3 md:grid-cols-2">
            {TIPS.map((t) => (
              <Link
                key={t.n}
                href={`/video?prompt=${encodeURIComponent(t.strong)}`}
                className="group flex flex-col rounded-2xl border border-white/10 bg-black/30 p-5 transition hover:border-pink/50"
              >
                <span className="flex items-baseline gap-3">
                  <span className="text-gradient font-display text-lg font-extrabold">{t.n}</span>
                  <span className="font-display text-lg font-extrabold">{t.title}</span>
                </span>
                <span className="mt-1 text-sm text-foreground/70">{t.tip}</span>
                <span className="mt-4 grid gap-2 text-sm">
                  <span className="rounded-xl border border-white/5 bg-white/[.03] px-3 py-2 text-foreground/50">
                    <span className="mr-2 text-xs font-bold uppercase tracking-wider text-foreground/40">Weak</span>
                    <span className="line-through decoration-foreground/30">{t.weak}</span>
                  </span>
                  <span className="rounded-xl border border-brand/30 bg-brand/10 px-3 py-2 text-foreground/90">
                    <span className="mr-2 text-xs font-bold uppercase tracking-wider text-pink">Strong</span>
                    {t.strong}
                  </span>
                </span>
                <span className="mt-4 flex items-center gap-2 text-sm font-semibold">
                  Try it <IconArrow className="h-4 w-4 transition group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
