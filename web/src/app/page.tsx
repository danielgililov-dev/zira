import Link from "next/link";
import { AgentBox } from "@/components/create/AgentBox";
import { Footer } from "@/components/Footer";
import { FAQ } from "@/components/home/FAQ";
import { Gallery } from "@/components/home/Gallery";
import { StartCards } from "@/components/home/StartCards";
import { IconArrow, IconBolt, IconLayers, IconMic, IconSparkle, IconUser, IconWave } from "@/components/Icons";
import { PROJECT_CREDITS, PLANS } from "@/lib/plans";

const MODELS = ["Kling", "Seedance", "Nano Banana", "ElevenLabs voices", "Claude"];

const TILES = [
  { Icon: IconUser, title: "Same character, every angle", text: "A full turnaround sheet keeps faces, hair and outfits identical in every scene." },
  { Icon: IconMic, title: "Talking videos", text: "Natural voices with lip-sync. Type the script, pick a voice, done." },
  { Icon: IconBolt, title: "Image to video", text: "Kling for fast clips, Seedance for the best motion. Up to 10 seconds." },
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
          <div className="bg-grid pointer-events-none absolute inset-0" />
          <div className="pointer-events-none absolute left-1/2 top-[-240px] h-[560px] w-[1000px] -translate-x-1/2 rounded-full bg-[#8183f4]/20 blur-[140px]" />
          <div className="relative mx-auto flex max-w-5xl flex-col items-center px-4 pb-10 pt-12 text-center md:pt-20">
            <div className="mb-5 flex items-center gap-2 text-sm text-muted">
              <span className="text-amber" aria-hidden>✦✦✦</span>
              AI characters, images and talking videos
            </div>
            <h1 className="font-display text-[5.5rem] font-extrabold leading-none tracking-tight md:text-[9rem]">
              <span className="text-gradient drop-shadow-[0_10px_60px_rgba(242,96,158,.35)]">Zira</span>
            </h1>
            <p className="mt-4 font-display text-2xl font-bold md:text-4xl">
              Create <span className="text-gradient">anything</span> you can imagine.
            </p>
            <p className="mt-4 max-w-2xl text-lg text-foreground/75">
              Design an original character once, then put them in pictures, videos and talking clips, and they look the
              same every time.
            </p>
            <div className="mt-9 flex w-full justify-center">
              <AgentBox />
            </div>
            <p className="mt-3 text-sm text-muted">
              The prompt helper is included with a plan. <Link href="/plans" className="underline">See plans</Link>
            </p>
            <div className="pill mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 rounded-3xl px-6 py-4 text-foreground/80">
              {MODELS.map((m) => (
                <span key={m} className="font-semibold">{m}</span>
              ))}
            </div>
            <Link href="/create" className="mt-8 flex items-center gap-2 rounded-2xl border border-line px-6 py-3 font-display text-lg font-bold hover:bg-white/5">
              Start creating <IconArrow />
            </Link>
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
              Recurring characters, series built to binge, and stories worth coming back to.
            </p>
            <div className="mt-6 flex items-center gap-4">
              <Link href="/start" className="btn-grad flex items-center gap-2 rounded-full px-7 py-3.5 font-display text-lg">Try now <IconArrow /></Link>
              <span className="text-sm text-foreground/70">Character + 5s video = {PROJECT_CREDITS} credits</span>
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
              ["1", "Character", "Describe them: hair, clothes, personality. Get a sheet from every angle."],
              ["2", "Video", "Pick the character, describe what happens, or give them lines to say."],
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
