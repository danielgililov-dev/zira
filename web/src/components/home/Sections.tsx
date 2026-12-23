import Link from "next/link";
import {
  AGENT_CREDITS, CHARACTER_CREDITS, DEFAULT_VIDEO_MODEL, IMAGE_CREDITS, PLANS, imageCredits, videoCredits,
} from "@/lib/plans";
import { IconArrow, IconBolt, IconCheck, IconFilm, IconImage, IconSparkle, IconUser } from "../Icons";
import { FAQ } from "./FAQ";

export function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="kicker">{children}</p>;
}

// ------------------------------------------------------------------ Zira in motion

const COLLAGE = ["/home/wall/winning-goal.webp", "/home/hero.webp", "/home/wall/birthday-chaos.webp"];
const IDEAS = [
  { title: "Pizza surprise", img: "/home/wall/pizza-dragon.webp", prompt: "@Me opens a pizza box and a tiny dragon is sitting on the slice, sneezing little flames." },
  { title: "Grandma reviews", img: "/home/wall/grandma-review.webp", prompt: "Grandma tries an energy drink for the first time, eyes go huge, and she sprints laps around the kitchen." },
  { title: "Neon ride", img: "/home/wall/neon-ride.webp", prompt: "@Me races my dog through a neon city at night on a scooter, lights streaking past." },
  { title: "Space cat", img: "/home/wall/space-cat.webp", prompt: "A chubby orange cat floats through a space station, chasing a fish that drifted out of its bowl." },
  { title: "Big night", img: "/home/ideas.webp", prompt: "Grandma gasps on stage at a fancy gala as the crowd cheers her name." },
  { title: "Magic study", img: "/home/image.webp", prompt: "@Me opens an old book at midnight and glowing dragons swirl out of the pages." },
];

export function InMotion() {
  return (
    <div className="grid overflow-hidden rounded-[32px] border border-white/10 bg-panel lg:grid-cols-[1.15fr_1fr]">
      {/* Left: a moving collage with the title on top */}
      <div className="relative min-h-[460px] overflow-hidden">
        <div className="absolute inset-0 grid grid-cols-3">
          {COLLAGE.map((src, i) => (
            <div key={src} className="overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element -- static art */}
              <img src={src} alt="" className="kb h-full w-full object-cover" style={{ animationDelay: `${-i * 3}s` }} />
            </div>
          ))}
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(12,12,16,.55),rgba(12,12,16,.85))]" />
        <div className="relative flex h-full min-h-[460px] flex-col items-center justify-center px-6 text-center">
          <Kicker>Zira video studio</Kicker>
          <p className="mt-3 font-fun text-6xl font-bold leading-[.9] md:text-7xl">
            ZIRA
            <br />
            <span className="headline-glow text-gradient">IN MOTION.</span>
          </p>
          <Link href="/video" className="btn-grad mt-7 flex items-center gap-2 rounded-full px-7 py-3.5 font-display text-lg">
            Start creating <IconArrow />
          </Link>
        </div>
      </div>

      {/* Right: ideas to start from */}
      <div className="flex flex-col p-5 md:p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#0c0c10] p-1 ring-2 ring-pink/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/z-mark.webp" alt="" className="h-full w-full" />
          </span>
          <div>
            <div className="font-display text-lg font-extrabold">Ideas to make tonight</div>
            <div className="text-sm text-muted">Tap one and make it with your own characters.</div>
          </div>
        </div>
        <div className="mt-4 grid flex-1 grid-cols-3 gap-2">
          {IDEAS.map((x) => (
            <Link key={x.title} href={`/video?prompt=${encodeURIComponent(x.prompt)}`} className="group relative overflow-hidden rounded-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.img} alt={x.title} className="aspect-[3/4] h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2 pb-2 pt-6 text-xs font-bold">{x.title}</span>
              <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/50 opacity-80"><IconFilm className="h-3.5 w-3.5" /></span>
            </Link>
          ))}
        </div>
        <Link href="/explore" className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 py-3 font-display font-bold transition hover:bg-white/10">
          Explore all ideas <IconArrow className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Pricing

const PERKS = [
  "Every tool on one credit balance",
  "Characters saved for every video",
  "Price shown before you create",
  "Failed videos refunded",
  "Prompt Assistant included",
  "Cancel anytime",
];

export function HomePricing() {
  const video = videoCredits(DEFAULT_VIDEO_MODEL, 10);
  const made: { Icon: typeof IconUser; title: string; note: string; credits: string }[] = [
    { Icon: IconUser, title: "Character sheet", note: "Every angle, used in every video", credits: `${CHARACTER_CREDITS} credits` },
    { Icon: IconImage, title: "Image", note: "Nano Banana, Seedream", credits: `from ${imageCredits("seedream", "2K")} credits` },
    { Icon: IconFilm, title: "5-second video", note: "Kling O3 · with sound", credits: `${videoCredits("kling", 5)} credits` },
    { Icon: IconFilm, title: "10-second video", note: "Seedance 2.5 Flash · 480p", credits: `${video} credits` },
    { Icon: IconFilm, title: "10-second HD video", note: "Seedance 2.5 Flash · 720p", credits: `${videoCredits("flash720", 10)} credits` },
    { Icon: IconBolt, title: "10-second best quality", note: "Seedance 2.5 · 720p", credits: `${videoCredits("seedance", 10)} credits` },
    { Icon: IconSparkle, title: "Prompt Assistant", note: "Your idea, as a ready prompt", credits: `${AGENT_CREDITS} credits` },
  ];
  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => (
          <div
            key={p.key}
            className={`relative flex flex-col rounded-3xl p-[1.5px] ${p.recommended ? "bg-grad shadow-[0_20px_70px_-25px_rgba(242,96,158,.7)]" : "bg-white/10"}`}
          >
            {p.recommended && (
              <span className="btn-grad absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide">Most popular</span>
            )}
            <div className="flex flex-1 flex-col rounded-[22px] bg-[#121218] p-6">
              <div className="font-display text-2xl font-extrabold">{p.name}</div>
              <div className="text-sm text-muted">{p.blurb}</div>
              <div className="mt-5 rounded-2xl bg-white/[.04] p-4">
                <div className="font-display text-4xl font-extrabold text-gradient">{p.credits.toLocaleString("en-US")}</div>
                <div className="font-semibold">credits / month</div>
                <div className="mt-1 text-sm text-muted">
                  ≈ {Math.floor(p.credits / IMAGE_CREDITS)} images · ≈ {Math.floor(p.credits / video)} ten-second videos*
                </div>
              </div>
              <div className="mt-5 flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-extrabold">${p.monthly}</span>
                <span className="text-sm text-muted">per month</span>
              </div>
              <Link
                href={`/plans?plan=${p.key}`}
                className={`mt-4 flex items-center justify-center rounded-2xl py-3 font-display font-bold transition ${p.recommended ? "btn-grad" : "bg-white text-black hover:bg-white/90"}`}
              >
                Get {p.name}
              </Link>
              <p className="mt-2 text-center text-xs text-muted">Billed monthly · cancel anytime</p>
              <ul className="mt-5 space-y-2 border-t border-white/10 pt-5 text-sm text-foreground/80">
                {PERKS.map((x) => (
                  <li key={x} className="flex items-center gap-2"><IconCheck className="h-4 w-4 shrink-0 text-pink" />{x}</li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted">All models included: Seedance 2.5, Seedance 2.5 Flash, Kling O3, Nano Banana, Seedream.</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-3xl border border-white/10 bg-panel p-6 md:p-7">
        <h3 className="font-display text-2xl font-extrabold">What your credits make</h3>
        <div className="mt-4 grid gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
          {made.map(({ Icon, title, note, credits }) => (
            <div key={title} className="flex items-center gap-3 border-b border-white/[.06] py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand"><Icon className="h-4.5 w-4.5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{title}</span>
                <span className="block truncate text-xs text-muted">{note}</span>
              </span>
              <span className="shrink-0 text-sm font-bold">{credits}</span>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted">
          * Ten-second videos on Seedance 2.5 Flash. The exact price is on the button before every creation, and failed
          creations give your credits back.
        </p>
      </div>
      <div className="mt-6 text-center">
        <Link href="/plans" className="text-gradient font-display font-bold">Compare plans and details →</Link>
        <p className="mx-auto mt-3 max-w-xl text-xs text-muted">
          Prices in USD. Plans renew monthly until you cancel. Monthly credits don&apos;t roll over. See the{" "}
          <Link href="/terms" className="underline">Terms</Link> and <Link href="/refund" className="underline">Refund Policy</Link>.
        </p>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ FAQ and the last call to action

export function HomeFaq() {
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
      <div>
        <Kicker>FAQ</Kicker>
        <h2 className="mt-3 font-fun text-5xl font-bold leading-[.95] md:text-6xl">
          Questions,
          <br />
          <span className="text-gradient">answered.</span>
        </h2>
        <p className="mt-4 text-muted">
          Something else? <Link href="/contact" className="underline hover:text-white">Get in touch.</Link>
        </p>
      </div>
      <FAQ plain />
    </div>
  );
}

export function FinalCta() {
  return (
    <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-panel px-6 py-16 text-center md:py-20">
      <div className="pointer-events-none absolute bottom-[-180px] left-1/2 h-[360px] w-[760px] -translate-x-1/2 rounded-full bg-[#f2609e]/25 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-[-140px] left-[30%] h-[260px] w-[420px] rounded-full bg-[#8183f4]/25 blur-[110px]" />
      {/* eslint-disable-next-line @next/next/no-img-element -- static brand art */}
      <img src="/brand/z-3d.webp" alt="" className="z-float relative mx-auto h-24 w-24 mix-blend-screen" />
      <h2 className="relative mt-4 font-fun text-5xl font-bold leading-[.95] md:text-6xl">
        Your first cartoon
        <br />
        <span className="headline-glow text-gradient">is minutes away.</span>
      </h2>
      <p className="relative mt-5 text-lg text-foreground/70">Type an idea, pick your cast. Zira does the rest.</p>
      <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link href="/video" className="btn-grad flex items-center gap-2 rounded-full px-8 py-4 font-display text-lg">
          Start creating <IconArrow />
        </Link>
        <Link href="#pricing" className="rounded-full border border-white/15 bg-white/5 px-8 py-4 font-display text-lg font-bold hover:bg-white/10">
          See pricing
        </Link>
      </div>
    </div>
  );
}
