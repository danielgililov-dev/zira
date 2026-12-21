import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Gallery } from "@/components/home/Gallery";
import { IconArrow } from "@/components/Icons";
import { VIDEO_MODELS } from "@/lib/plans";

export const metadata = { title: "Explore — Zira" };

const MODELS = [
  { name: "Nano Banana Pro", use: "Character sheets: a cartoon character from every angle, described or from your photo", href: "/character" },
  { name: "Nano Banana 2", use: "Cartoon pictures, with or without your character", href: "/image" },
  { name: VIDEO_MODELS.seedance.label, use: `Video: ${VIDEO_MODELS.seedance.note}, voices and lip-sync`, href: "/video" },
  { name: VIDEO_MODELS.flash480.label, use: `Video: ${VIDEO_MODELS.flash480.note}, cheaper`, href: "/video" },
  { name: VIDEO_MODELS.kling.label, use: `Video: ${VIDEO_MODELS.kling.note}`, href: "/video" },
  { name: "Claude", use: "Prompt Assistant: ideas and ready-to-use prompts", href: "/prompt" },
];

export default function ExplorePage() {
  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-32 pt-10">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Explore</h1>
        <p className="mb-7 mt-2 text-lg text-muted">Ideas to start from, and the models behind every tool.</p>
        <Gallery />
        <div className="mesh mt-14 rounded-3xl border border-white/10 p-7 md:p-10">
          <h2 className="font-display text-4xl font-extrabold leading-tight md:text-5xl">GLOBAL MODELS<br /><span className="text-gradient">ACCESS</span></h2>
          <p className="mt-4 max-w-xl text-lg text-foreground/80">Pick the model for each video: better models cost more credits. One plan, one credit balance.</p>
          <div className="mt-8 grid gap-3 md:grid-cols-2">
            {MODELS.map((m) => (
              <Link key={m.name} href={m.href} className="group flex items-center justify-between rounded-2xl border border-white/10 bg-black/30 p-4 hover:border-pink/50">
                <span>
                  <span className="block font-display text-lg font-extrabold">{m.name}</span>
                  <span className="text-sm text-foreground/70">{m.use}</span>
                </span>
                <IconArrow className="h-5 w-5 shrink-0 transition group-hover:translate-x-1" />
              </Link>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
