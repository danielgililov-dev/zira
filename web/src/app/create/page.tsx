import { FirstRunBanner } from "@/components/home/CreateHub";
import { StartCards } from "@/components/home/StartCards";
import { Footer } from "@/components/Footer";
import { AgentBox } from "@/components/create/AgentBox";

export const metadata = { title: "Start creating — Zira" };

export default function CreatePage() {
  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-32 pt-10">
        <FirstRunBanner />
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Start creating</h1>
        <p className="mb-7 mt-2 text-lg text-muted">Choose what you want to make.</p>
        <StartCards />
        <h2 className="mb-5 mt-14 font-display text-3xl font-extrabold">Need an idea?</h2>
        <AgentBox />
      </main>
      <Footer />
    </>
  );
}
