import Link from "next/link";
import { Footer } from "@/components/Footer";
import { FAQ } from "@/components/home/FAQ";
import { Gallery } from "@/components/home/Gallery";
import { HeroStrip, HeroWall } from "@/components/home/HeroWall";
import { StartCards } from "@/components/home/StartCards";
import { IconArrow, IconBolt, IconFilm, IconLayers, IconSparkle, IconUser, IconWave } from "@/components/Icons";
import { PROJECT_CREDITS, PLANS, SIGNUP_CREDITS } from "@/lib/plans";

const MODELS = ["Seedance 2.5", "Seedance 2.5 Flash", "Kling O3", "Nano Banana Pro", "Claude"];

const TILES = [
  { Icon: IconUser, title: "Turn yourself into a cartoon", text: "Upload a photo and get your cartoon self from every angle, or describe someone new." },
  { Icon: IconFilm, title: "Scenes with sound", text: "Voices, lip-sync and sound effects come with every video. Up to 3 characters in one scene." },
  { Icon: IconBolt, title: "Choose your model", text: "Seedance 2.5 for the best quality, Flash or Kling to save credits. Up to 30 seconds." },
  { Icon: IconSparkle, title: "Prompt helper", text: "Stuck? Describe a rough idea and get a ready-to-use prompt." },
  { Icon: IconLayers, title: "One credit balance", text: "Every tool on one plan. Prices are shown before you create." },
  { Icon: IconWave, title: "Made for vertical", text: "9:16 by default, for TikTok, Reels and Shorts." },
];

export default function Home() {
  return (
    <>
      <main className="flex-1 pb-20">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" />
          <div className="pointer-events-none absolute left-1/2 top-[-200px] h-[620px] w-[1100px] -translate-x-1/2 rounded-full bg-[#8183f4]/20 blur-[150px]" />
          <div className="pointer-events-none absolute left-1/2 top-[120px] h-[340px] w-[640px] -translate-x-[20%] rounded-full bg-[#f2609e]/15 blur-[120px]" />
          <HeroWall />
          <div className="relative mx-auto flex max-w-3xl flex-col items-center px-4 pb-16 pt-10 text-center md:pt-16">
            {/* Cinematic wordmark: the 3D ribbon Z floats as the first letter of "Zira". */}
            <h1 className="relative flex items-end font-fun text-[6rem] font-bold leading-[.8] md:text-[11rem]" aria-label="Zira">
              <span className="relative -mr-[.1em] inline-block h-[1.3em] w-[1.3em] shrink-0 self-center">
                <span className="z-glow pointer-events-none absolute -bottom-[.08em] left-1/2 h-[.22em] w-[1.1em] rounded-[50%] bg-[radial-gradient(closest-side,rgba(253,180,60,.75),rgba(242,96,158,.45),transparent)] blur-[10px]" />
                {/* eslint-disable-next-line @next/next/no-img-element -- static brand art */}
                <img src="/brand/z-3d.webp" alt="" className="z-float relative h-full w-full select-none mix-blend-screen" draggable={false} />
              </span>
              <span aria-hidden className="wordmark-glow pb-[.12em]">
                ir<span className="text-gradient">a</span>
              </span>
            </h1>
            <p className="mt-6 font-fun text-5xl font-bold leading-[1.02] md:text-[5.5rem]">
              Your idea.
              <br />
              <span className="headline-glow text-gradient">Now a cartoon.</span>
            </p>
            <p className="mt-6 text-lg text-foreground/70 md:text-xl">Type what happens. Get an animated video with voices and sound.</p>
            <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
              <Link href="/video" className="btn-grad flex items-center gap-2 rounded-full px-8 py-4 font-display text-lg shadow-[0_10px_40px_-8px_rgba(242,96,158,.6)]">
                Make a video <IconArrow />
              </Link>
              <Link href="/character" className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-8 py-4 font-display text-lg font-bold backdrop-blur hover:bg-white/10">
                Create a character
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted">Free to start: {SIGNUP_CREDITS} credits when you sign up</p>
            <HeroStrip />
            <div className="mt-10 max-w-xs xl:mt-14 text-[11px] font-semibold uppercase leading-6 tracking-[.18em] text-muted/80 md:max-w-none md:whitespace-nowrap md:text-xs md:tracking-[.25em]">
              Powered by {MODELS.join(" · ")}
            </div>
          </div>
        </section>

        {/* Start creating */}
        <section className="mx-auto max-w-5xl px-4 pt-14">
          <h2 className="font-display text-4xl font-extrabold tracking-tight">Start creating</h2>
          <p className="mb-7 mt-2 text-lg text-muted">Choose what you want to make.</p>
          <StartCards />
        </section>

        {/* Creator series banner */}
        <section className="mx-auto max-w-5xl px-4 pt-14">
          <div className="mesh relative overflow-hidden rounded-3xl border border-white/10 p-8 md:p-12">
            <h2 className="font-display text-4xl font-extrabold tracking-tight md:text-5xl">ZIRA CREATOR</h2>
            <p className="mt-4 max-w-md text-lg text-foreground/80">
              Recurring cartoon characters, series built to binge, and stories worth coming back to.
            </p>
            <div className="mt-6 flex items-center gap-4">
              <Link href="/start" className="btn-grad flex items-center gap-2 rounded-full px-7 py-3.5 font-display text-lg">Try now <IconArrow /></Link>
              <span className="text-sm text-foreground/70">Character + 10s video = {PROJECT_CREDITS} credits</span>
            </div>
          </div>
        </section>

        {/* Feature tiles */}
        <section id="features" className="mx-auto grid max-w-5xl gap-4 px-4 pt-6 sm:grid-cols-2 lg:grid-cols-3">
          {TILES.map(({ Icon, title, text }) => (
            <div key={title} className="card-tile rounded-3xl p-6">
              <Icon className="h-8 w-8 text-brand" />
              <div className="mt-6 font-display text-xl font-extrabold">{title}</div>
              <p className="mt-2 text-muted">{text}</p>
            </div>
          ))}
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-5xl px-4 pt-20">
          <h2 className="font-display text-4xl font-extrabold tracking-tight">How it works</h2>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {[
              ["1", "Character", "Pick a preset and describe them, or upload a photo of yourself. Get a sheet from every angle."],
              ["2", "Video", "Pick up to 3 characters, @mention them and write what happens and what they say."],
              ["3", "Save", "Download and post. Everything is kept in My creations."],
            ].map(([n, t, d]) => (
              <div key={n} className="rounded-3xl border border-line bg-panel p-6">
                <span className="btn-grad grid h-10 w-10 place-items-center rounded-full font-display text-lg">{n}</span>
                <div className="mt-4 font-display text-2xl font-extrabold">{t}</div>
                <p className="mt-2 text-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Explore */}
        <section className="mx-auto max-w-5xl px-4 pt-20">
          <h2 className="font-display text-4xl font-extrabold tracking-tight">Explore ideas</h2>
          <p className="mb-7 mt-2 text-lg text-muted">A few stories to start from. Make them with your own characters.</p>
          <Gallery />
        </section>

        {/* Pricing teaser */}
        <section className="mx-auto max-w-5xl px-4 pt-20">
          <h2 className="font-display text-4xl font-extrabold tracking-tight">Simple plans</h2>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {PLANS.map((p) => (
              <Link key={p.key} href={`/plans?plan=${p.key}`} className={`rounded-3xl border p-6 transition hover:-translate-y-0.5 ${p.recommended ? "border-brand glow bg-panel" : "border-line bg-panel"}`}>
                <div className="flex items-center justify-between">
                  <span className="font-display text-2xl font-extrabold">{p.name}</span>
                  {p.recommended && <span className="btn-grad rounded-full px-3 py-1 text-xs">Recommended</span>}
                </div>
                <div className="mt-3"><span className="font-display text-4xl font-extrabold">${p.monthly}</span><span className="text-muted">/month</span></div>
                <div className="mt-2 text-muted">{p.credits.toLocaleString("en-US")} credits each month</div>
              </Link>
            ))}
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl px-4 pt-20">
          <h2 className="mb-7 font-display text-4xl font-extrabold tracking-tight">Questions</h2>
          <FAQ />
        </section>
      </main>
      <Footer />
    </>
  );
}
