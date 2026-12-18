import { Footer } from "@/components/Footer";
import { PlanPicker } from "@/components/PlanPicker";
import { PlanTable } from "@/components/PlanTable";

export const metadata = { title: "Plans — Zira" };

export default function PlansPage() {
  return (
    <>
      <main className="flex-1 px-4 pb-24 pt-10">
        <div className="mx-auto max-w-xl">
          <h1 className="font-display text-4xl font-extrabold tracking-tight md:text-5xl">
            Pick your <span className="text-gradient">plan</span>
          </h1>
          <p className="mb-8 mt-2 text-lg text-muted">One credit balance for every tool. Cancel anytime.</p>
          <PlanPicker />
        </div>
        <PlanTable />
      </main>
      <Footer />
    </>
  );
}
