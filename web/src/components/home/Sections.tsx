import Link from "next/link";
import { FULL_PROMPT_BY_IMG } from "@/lib/ideas";
import {
  AGENT_CREDITS, CHARACTER_CREDITS, CHEAPEST_VIDEO_MODEL, IMAGE_CREDITS, PLANS, imageCredits, videoCredits,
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
  { title: "Magic study", img: "/home/image.webp", prompt: "@Me opens an old book at midnight and glowing dragons swirl out of the pages.",
    full: 'Shot 1: at midnight in a dusty library, @Me blows dust off an old book: "What\'s this?" Shot 2: the book creaks open and glowing dragons swirl out of the pages. Shot 3: the tiny dragons loop around @Me\'s head as @Me laughs and ducks. Shot 4: one dragon lands on @Me\'s finger and bows; @Me whispers: "Best homework ever." Magical golden glow, floating sparkles, whimsical pacing.' },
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
            <Link key={x.title} href={`/video?prompt=${encodeURIComponent(("full" in x ? x.full : undefined) ?? FULL_PROMPT_BY_IMG[x.img] ?? x.prompt)}`} className="group relative overflow-hidden rounded-xl">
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

const MAX_CREDITS = Math.max(...PLANS.map((p) => p.credits));
const perCredit = (p: (typeof PLANS)[number]) => p.monthly / p.credits;

/** Each plan steps up from the last: same tools everywhere, so the cards sell the real differences (amount and value). */
function planPerks(i: number): { lead: string; items: string[] } {
  const p = PLANS[i];
  const shortVid = videoCredits(CHEAPEST_VIDEO_MODEL, 5);
  const videos = Math.floor(p.credits / shortVid);
  const images = Math.floor(p.credits / IMAGE_CREDITS);
  if (i === 0) {
    return {
      lead: "Includes:",
      items: [`${p.credits} credits every month`, `≈ ${videos} short videos or ${images} images`, "Every tool and every model", "Characters saved for every video", "Failed creations refunded"],
    };
  }
  const prev = PLANS[i - 1];
  const save = Math.round((1 - perCredit(p) / perCredit(PLANS[0])) * 100);
  return {
    lead: `Everything in ${prev.name}, plus:`,
    items: [
      `${(p.credits / PLANS[0].credits).toFixed(p.credits % PLANS[0].credits ? 1 : 0).replace(/\.0$/, "")}× the credits of ${PLANS[0].name}`,
      `≈ ${videos} short videos or ${images} images`,
      `${save}% less per credit than ${PLANS[0].name}`,
      ...(i === PLANS.length - 1 ? ["Enough to post every day", "Best value per video"] : ["Room for a few videos a week"]),
    ],
  };
}

export function HomePricing() {
  const video = videoCredits(CHEAPEST_VIDEO_MODEL, 10);
  const made: { Icon: typeof IconUser; title: string; note: string; credits: string }[] = [
    { Icon: IconUser, title: "Character sheet", note: "Every angle, used in every video", credits: `${CHARACTER_CREDITS} credits` },
    { Icon: IconImage, title: "Image", note: "Nano Banana, Seedream", credits: `from ${imageCredits("seedream", "2K")} credits` },
    { Icon: IconFilm, title: "5-second video", note: "Seedance 2.6 Flash · with sound", credits: `${videoCredits(CHEAPEST_VIDEO_MODEL, 5)} credits` },
    { Icon: IconFilm, title: "10-second HD video", note: "Seedance 2.6 Flash · 720p", credits: `${video} credits` },
    { Icon: IconBolt, title: "10-second best quality", note: "Seedance 2.5 · 720p", credits: `${videoCredits("seedance", 10)} credits` },
    { Icon: IconSparkle, title: "Prompt Assistant", note: "Your idea, as a ready prompt", credits: `${AGENT_CREDITS} credits` },
  ];
  return (
    <>
      <div className="grid items-start gap-5 md:grid-cols-3 md:gap-4">
        {PLANS.map((p, i) => {
          const top = i === PLANS.length - 1;
          const mid = i > 0 && !top;
          const { lead, items } = planPerks(i);
          return (
            <div
              key={p.key}
              className={`relative flex flex-col rounded-3xl p-[1.5px] transition ${
                top ? "bg-grad shadow-[0_30px_90px_-25px_rgba(242,96,158,.75)]" : mid ? "bg-gradient-to-b from-brand/60 to-white/10 md:mt-8" : "bg-white/10 md:mt-16"
              }`}
            >
              {top && (
                <span className="btn-grad absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide">Best value · most popular</span>
              )}
              <div className={`flex flex-1 flex-col rounded-[22px] p-6 ${top ? "bg-[#15131c] md:py-9" : mid ? "bg-[#121218]" : "bg-[#0f0f14]"}`}>
                <div className={`font-display font-extrabold ${top ? "text-3xl" : "text-2xl"}`}>{p.name}</div>
                <div className="text-sm text-muted">{p.blurb}</div>

                <div className={`mt-5 font-display font-extrabold leading-none ${top ? "text-6xl text-gradient" : mid ? "text-5xl text-brand" : "text-5xl text-foreground/90"}`}>
                  {p.credits.toLocaleString("en-US")}
                </div>
                <div className="mt-1 font-semibold">credits / month</div>
                {/* How much you get, against the biggest plan */}
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/[.06]">
                  <div className={`h-full rounded-full ${top ? "bg-grad" : mid ? "bg-brand" : "bg-white/40"}`} style={{ width: `${Math.max(8, (p.credits / MAX_CREDITS) * 100)}%` }} />
                </div>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-extrabold">${p.monthly}</span>
                  <span className="text-sm text-muted">per month</span>
                </div>

                <Link
                  href={`/plans?plan=${p.key}`}
                  className={`mt-5 flex items-center justify-center rounded-2xl py-3 font-display font-bold transition ${
                    top ? "btn-grad py-3.5 text-lg" : mid ? "bg-white text-black hover:bg-white/90" : "border border-white/15 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  Get {p.name}
                </Link>
                <p className="mt-2 text-center text-xs text-muted">Billed monthly · cancel anytime</p>

                <div className="mt-5 border-t border-white/10 pt-5">
                  <div className="text-xs font-bold uppercase tracking-[.15em] text-muted">{lead}</div>
                  <ul className="mt-3 space-y-2 text-sm text-foreground/85">
                    {items.map((x) => (
                      <li key={x} className="flex items-start gap-2">
                        <IconCheck className={`mt-0.5 h-4 w-4 shrink-0 ${top ? "text-amber" : mid ? "text-brand" : "text-foreground/50"}`} />
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 rounded-3xl border border-white/10 bg-panel p-6 md:mt-12 md:p-7">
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
          Short video = 5 seconds on Seedance 2.6 Flash with sound. The exact price is on the button before every creation, and
          failed creations give your credits back.
        </p>
      </div>
      <div className="mt-6 text-center">
        <Link href="/plans" className="text-gradient font-display font-bold">Compare plans and details →</Link>
        <p className="mx-auto mt-3 max-w-xl text-xs text-muted">
          Prices in USD. Plans renew monthly until you cancel. Unused credits don&apos;t carry over to next month. See the{" "}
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
