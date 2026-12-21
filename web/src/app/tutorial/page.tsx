import Link from "next/link";
import { Footer } from "@/components/Footer";
import { FAQ } from "@/components/home/FAQ";
import { IconArrow } from "@/components/Icons";
import { PROJECT_CREDITS } from "@/lib/plans";

export const metadata = { title: "Tutorial — Zira" };

const STEPS = [
  ["Create your character", "Open Characters. Pick a preset (Boy, Girl, Teen, Woman, Man, Grandma, Grandpa or Custom) and describe them, or choose From a photo to make yourself. Give them a name. You get one sheet showing them from every angle."],
  ["Pick your cast", "In Video Generator, pick up to 3 characters. Add a picture of a place or a prop if you like (up to 4 pictures in all)."],
  ["Write the scene", "Type what happens and @mention your characters. Put what they say in quotes: the video comes with their voices, lip-sync and sound effects."],
  ["Choose a model and length", "Seedance 2.5 for the best look, Flash or Kling to save credits. Pick 4 to 30 seconds and the shape."],
  ["Save and post", "Download from the result or from My creations. Everything is 9:16 by default, ready for TikTok, Reels and Shorts."],
];

export default function TutorialPage() {
  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-32 pt-12">
        <div className="flex items-center justify-center gap-4 text-sm font-bold uppercase tracking-[.2em] text-amber">
          <span className="h-px w-12 bg-amber/50" /> Full tutorial <span className="h-px w-12 bg-amber/50" />
        </div>
        <h1 className="mt-4 text-center font-display text-5xl font-extrabold leading-tight tracking-tight">
          Make AI cartoon videos <span className="text-gradient">with your own character.</span>
        </h1>
        <p className="mt-4 text-center text-lg text-muted">A character and a 10-second video costs {PROJECT_CREDITS} credits.</p>
        <ol className="mt-10 space-y-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="flex gap-4 rounded-3xl border border-line bg-panel p-5">
              <span className="btn-grad grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-lg">{i + 1}</span>
              <span>
                <span className="block font-display text-xl font-extrabold">{t}</span>
                <span className="mt-1 block text-muted">{d}</span>
              </span>
            </li>
          ))}
        </ol>
        <Link href="/start" className="btn-grad mt-8 flex items-center justify-center gap-2 rounded-2xl py-4 font-display text-xl">Start creating <IconArrow /></Link>
        <p className="mt-3 text-center text-muted">Follow along with your own character. A paid plan is required to generate. <Link href="/plans" className="underline">View plans.</Link></p>
        <div className="mt-14"><FAQ /></div>
      </main>
      <Footer />
    </>
  );
}
