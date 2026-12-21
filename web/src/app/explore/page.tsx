import Link from "next/link";
import { Footer } from "@/components/Footer";
import { IdeaCarousel } from "@/components/home/Gallery";
import { IconArrow } from "@/components/Icons";

export const metadata = { title: "Story ideas — Zira" };

/** Quick prompt tricks. Tapping one opens the video generator with its example. */
const TRICKS = [
  { title: "Start mid-action", hue: 20, example: "@Me flips a pancake so high it sticks to the ceiling, then slowly looks up." },
  { title: "Put lines in quotes", hue: 330, example: '@Me stares into the empty pizza box: "Who. Ate. My. Pizza?!"' },
  { title: "Zoom in on faces", hue: 280, example: "Grandma tries the hot sauce. Extreme close-up: her eyes water, steam shoots out of her ears." },
  { title: "Twist the ending", hue: 200, example: "@Me wins the race and lifts the trophy... then a toddler walks past with a bigger one." },
  { title: "Keep it short", hue: 150, example: "The alarm rings. @Me sprints to the bus in pajamas. The whole bus bursts out laughing." },
  { title: "@mention your cast", hue: 45, example: '@Me and @Grandma bake cookies, the mixer explodes flour everywhere. @Grandma: "Again?"' },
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
          <h2 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">
            Prompt <span className="text-gradient">tricks</span>
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TRICKS.map((t, i) => (
              <Link
                key={t.title}
                href={`/video?prompt=${encodeURIComponent(t.example)}`}
                className={`group relative flex flex-col overflow-hidden rounded-3xl border border-white/10 p-5 transition duration-300 hover:-translate-y-1 hover:border-white/25 ${i % 2 ? "hover:rotate-[0.6deg]" : "hover:-rotate-[0.6deg]"}`}
                style={{ background: `radial-gradient(120% 90% at 0% 0%, hsl(${t.hue} 80% 55% / .22), transparent 60%), rgba(0,0,0,.35)` }}
              >
                <span
                  className="absolute -bottom-7 right-3 select-none font-display text-[7rem] font-extrabold leading-none opacity-15 transition group-hover:opacity-25"
                  style={{ color: `hsl(${t.hue} 85% 65%)` }}
                  aria-hidden
                >
                  {i + 1}
                </span>
                <span className="relative font-display text-xl font-extrabold">{t.title}</span>
                <span className="relative mt-3 flex-1 rounded-2xl bg-white/[.06] px-4 py-3 text-[15px] leading-snug text-foreground/85">{t.example}</span>
                <span
                  className="relative mt-4 inline-flex w-fit items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold text-ink transition group-hover:gap-2.5"
                  style={{ background: `hsl(${t.hue} 85% 72%)` }}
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
