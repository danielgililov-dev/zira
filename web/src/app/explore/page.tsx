import Link from "next/link";
import { Footer } from "@/components/Footer";
import { IdeaCarousel } from "@/components/home/Gallery";
import { IconArrow } from "@/components/Icons";

export const metadata = { title: "Story ideas — Zira" };

/** Zira's theme colours: purple, pink, orange. */
const TINTS = ["129, 131, 244", "242, 96, 158", "253, 180, 60"];

/** Quick prompt tricks. Tapping one opens the video generator with its example. */
const TRICKS = [
  { title: "Start mid-action", tint: 0, example: "@Me flips a pancake so high it sticks to the ceiling, then slowly looks up." },
  { title: "Put lines in quotes", tint: 1, example: '@Me stares into the empty pizza box: "Who. Ate. My. Pizza?!"' },
  { title: "Zoom in on faces", tint: 2, example: "Grandma tries the hot sauce. Extreme close-up: her eyes water, steam shoots out of her ears." },
  { title: "Twist the ending", tint: 0, example: "@Me wins the race and lifts the trophy... then a toddler walks past with a bigger one." },
  { title: "Keep it short", tint: 1, example: "The alarm rings. @Me sprints to the bus in pajamas. The whole bus bursts out laughing." },
  { title: "@mention your cast", tint: 2, example: '@Me and @Grandma bake cookies, the mixer explodes flour everywhere. @Grandma: "Again?"' },
];

export default function ExplorePage() {
  return (
    <>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-32 pt-8 md:px-8 lg:pt-2">
        <div className="text-sm font-bold uppercase tracking-[.25em] text-brand">Templates</div>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight md:text-6xl">Story <span className="text-gradient">ideas</span></h1>
        <p className="mb-8 mt-3 text-lg text-muted">Proven viral stories. Tap one, then swap in your characters with @mentions.</p>
        <IdeaCarousel />
        <div className="mesh mt-14 rounded-3xl border border-white/10 p-6 md:p-8">
          <h2 className="font-display text-3xl font-extrabold leading-tight md:text-5xl">
            PROMPTS BUILT TO <span className="text-gradient">GO VIRAL</span>
          </h2>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TRICKS.map((t, i) => (
              <Link
                key={t.title}
                href={`/video?prompt=${encodeURIComponent(t.example)}`}
                className={`group relative flex flex-col overflow-hidden rounded-3xl border border-white/10 p-5 transition duration-300 hover:-translate-y-1 hover:border-white/25 ${i % 2 ? "hover:rotate-[0.6deg]" : "hover:-rotate-[0.6deg]"}`}
                style={{ background: `radial-gradient(120% 90% at 0% 0%, rgba(${TINTS[t.tint]}, .22), transparent 60%), rgba(0,0,0,.35)` }}
              >
                <span
                  className="text-gradient absolute -bottom-7 right-3 select-none font-display text-[7rem] font-extrabold leading-none opacity-20 transition group-hover:opacity-35"
                  aria-hidden
                >
                  {i + 1}
                </span>
                <span className="relative font-display text-xl font-extrabold">{t.title}</span>
                <span className="relative mt-3 flex-1 rounded-2xl bg-white/[.06] px-4 py-3 text-[15px] leading-snug text-foreground/85">{t.example}</span>
                <span
                  className="btn-grad relative mt-4 inline-flex w-fit items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition group-hover:gap-2.5"
                >
                  Try it <IconArrow className="h-4 w-4" />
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
