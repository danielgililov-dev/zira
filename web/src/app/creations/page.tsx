import { CreationsView } from "@/components/CreationsView";
import { Footer } from "@/components/Footer";

export const metadata = { title: "My creations — Zira" };

export default function CreationsPage() {
  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-32 pt-10">
        <h1 className="mb-6 font-display text-4xl font-extrabold tracking-tight">My creations</h1>
        <CreationsView />
      </main>
      <Footer />
    </>
  );
}
