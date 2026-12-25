import Link from "next/link";
import { Footer } from "@/components/Footer";
import { CastDemo } from "@/components/home/CastDemo";
import { HeroStrip, HeroWall } from "@/components/home/HeroWall";
import { FinalCta, HomeFaq, HomePricing, InMotion, Kicker } from "@/components/home/Sections";
import { IconArrow } from "@/components/Icons";
import { PLANS } from "@/lib/plans";

const MODELS = ["Seedance 2.5", "Seedance 2.6 Flash", "Seedance 2.5 Flash", "Nano Banana Pro", "Claude"];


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
            <p className="mt-4 text-sm text-muted">Plans from ${PLANS[0].monthly}/month · cancel anytime</p>
            <HeroStrip />
            <div className="mt-10 max-w-xs xl:mt-14 text-[11px] font-semibold uppercase leading-6 tracking-[.18em] text-muted/80 md:max-w-none md:whitespace-nowrap md:text-xs md:tracking-[.25em]">
              Powered by {MODELS.join(" · ")}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-4 pt-24 md:pt-28">
          <div className="text-center">
            <Kicker>How it works</Kicker>
            <h2 className="mt-4 font-fun text-5xl font-bold leading-[.95] md:text-7xl">
              Make a character.
              <br />
              <span className="headline-glow text-gradient">Make them a star.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-lg text-foreground/70">
              Build your cast once, then put them in any story. Get a video ready to post, with voices and sound.
            </p>
          </div>
          <CastDemo />
        </section>

        {/* Showcase */}
        <section className="mx-auto max-w-6xl px-4 pt-24">
          <InMotion />
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-24">
          <div className="mb-10 text-center">
            <Kicker>Pricing</Kicker>
            <h2 className="mt-4 font-fun text-5xl font-bold leading-[.95] md:text-6xl">Pick how much you want to make.</h2>
            <p className="mt-4 text-lg text-foreground/70">Every tool on every plan. The difference is your monthly credits.</p>
          </div>
          <HomePricing />
        </section>

        <section id="faq" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-24">
          <HomeFaq />
        </section>

        <section className="mx-auto max-w-6xl px-4 pt-24">
          <FinalCta />
        </section>
      </main>
      <Footer />
    </>
  );
}
