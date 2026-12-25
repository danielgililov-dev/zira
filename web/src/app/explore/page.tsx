import Link from "next/link";
import { Footer } from "@/components/Footer";
import { IdeaCarousel } from "@/components/home/Gallery";
import { IconArrow } from "@/components/Icons";

export const metadata = { title: "Story ideas — Zira" };

/** Zira's theme colours: purple, pink, orange. */
const TINTS = ["129, 131, 244", "242, 96, 158", "253, 180, 60"];

/** Quick prompt tricks. Tapping one opens the video generator with its example. */
const TRICKS = [
  { title: "Start mid-action", tint: 0, example: "@Me flips a pancake so high it sticks to the ceiling, then slowly looks up.",
    full: 'Shot 1: mid-air, a pancake spins toward the ceiling as @Me yells: "Watch this!" Shot 2: SPLAT, it sticks to the ceiling; @Me freezes, pan still raised. Shot 3: slow tilt up, close-up of @Me\'s face: "...It\'ll come down. Right?" Shot 4: the pancake peels off and lands perfectly on @Me\'s head; @Me grins at the camera: "Nailed it." Bright morning kitchen, fast pacing, punchy comedic timing.' },
  { title: "Put lines in quotes", tint: 1, example: '@Me stares into the empty pizza box: "Who. Ate. My. Pizza?!"',
    full: 'Shot 1: @Me opens a pizza box with a huge smile: "Pizza time!" Shot 2: close-up: the box is empty except for crumbs. Shot 3: extreme close-up as @Me\'s eye twitches: "Who. Ate. My. Pizza?!" Shot 4: smash cut to the dog on the couch with cheese on its nose, slowly looking away; @Me points: "YOU?!" Cozy living room, warm evening light, fast comedic pacing.' },
  { title: "Zoom in on faces", tint: 2, example: "Grandma tries the hot sauce. Extreme close-up: her eyes water, steam shoots out of her ears.",
    full: 'Shot 1: @Me hands Grandma a tiny bottle: "The hottest sauce in the world." Shot 2: Grandma laughs: "Please, I\'ve had worse," and takes a big spoonful. Shot 3: extreme close-up: her eyes water, her face turns bright red, and steam whistles out of her ears. Shot 4: close-up of @Me, jaw dropped, as Grandma calmly says: "...Needs more spice." Kitchen table, warm light, very expressive faces, fast pacing.' },
  { title: "Twist the ending", tint: 0, example: "@Me wins the race and lifts the trophy... then a toddler walks past with a bigger one.",
    full: 'Shot 1: @Me sprints across the finish line as the crowd roars. Shot 2: @Me lifts a shiny trophy high: "I\'m the champion!" Shot 3: a toddler waddles past carrying a trophy twice as big, and the crowd goes silent. Shot 4: close-up of @Me slowly lowering the trophy: "...How?" Sunny stadium, slow motion on the reveal, comedic timing.' },
  { title: "Keep it short", tint: 1, example: "The alarm rings. @Me sprints to the bus in pajamas. The whole bus bursts out laughing.",
    full: 'Shot 1: the alarm blares and @Me bolts upright: "I\'m late!" Shot 2: @Me sprints down the street in pajamas and one slipper. Shot 3: @Me leaps onto the bus just as the doors close: "Made it!" Shot 4: the whole bus bursts out laughing; @Me looks down at the pajamas and facepalms. Morning city light, fast cuts, no dead air.' },
  { title: "@mention your cast", tint: 2, example: '@Me and @Grandma bake cookies, the mixer explodes flour everywhere. @Grandma: "Again?"',
    full: 'Shot 1: @Me and Grandma tie on aprons: "Best cookies ever, let\'s go!" Shot 2: @Me cranks the mixer to max and flour explodes everywhere. Shot 3: two flour-covered faces stare at each other in total silence. Shot 4: Grandma wipes her glasses and sighs: "Again?" @Me grins: "Again!" Cozy kitchen, warm light, fast comedic pacing.' },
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
            HOW TO <span className="text-gradient">GO VIRAL</span>
          </h2>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TRICKS.map((t, i) => (
              <Link
                key={t.title}
                href={`/video?prompt=${encodeURIComponent(t.full)}`}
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
