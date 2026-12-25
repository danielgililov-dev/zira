"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { post } from "@/lib/client";
import {
  AGENT_CREDITS, CHARACTER_CREDITS, IMAGE_CREDITS, PLANS, PROJECT_CREDITS, videoCredits, type Plan, type PlanKey,
} from "@/lib/plans";
import { IconCheck, IconChevron } from "./Icons";
import { useMe } from "./MeProvider";

function makes(p: Plan) {
  const n = (cost: number) => Math.floor(p.credits / cost).toLocaleString("en-US");
  return [
    `${n(CHARACTER_CREDITS)} characters (every angle)`,
    `${n(IMAGE_CREDITS)} images`,
    `${n(videoCredits("flash720", 10))} ten-second videos on Seedance 2.6 Flash, or ${n(videoCredits("seedance", 10))} on Seedance 2.5`,
    `${n(AGENT_CREDITS)} prompt-helper messages`,
  ];
}

export function PlanPicker({ onBack, compact = false }: { onBack?: () => void; compact?: boolean }) {
  const { me, closePlans } = useMe();
  const router = useRouter();
  const [chosen, setChosen] = useState<PlanKey>("plus");
  const [showMakes, setShowMakes] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("plan");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preselect the plan named in the link
    if (PLANS.some((p) => p.key === wanted)) setChosen(wanted as PlanKey);
  }, []);
  const plan = PLANS.find((p) => p.key === chosen)!;
  const plus = PLANS.find((p) => p.recommended)!;
  const others = PLANS.filter((p) => !p.recommended);

  const start = async () => {
    setErr(null);
    if (!me?.signedIn) {
      closePlans();
      router.push(`/login?next=${encodeURIComponent(`/plans?plan=${chosen}`)}`);
      return;
    }
    if (!me.billing) {
      setErr(
        me.localDev
          ? "Payments aren't connected yet. For local testing, set ZIRA_DEV_PLAN=plus in web/.env.local and restart."
          : "Payments aren't connected yet. Please check back soon.",
      );
      return;
    }
    setBusy(true);
    try {
      const { url } = await post<{ url: string }>("/api/billing/checkout", { plan: chosen, next: window.location.pathname === "/plans" ? "/home" : window.location.pathname });
      window.location.href = url;
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div>
      <button
        onClick={() => setChosen(plus.key)}
        className={`relative w-full rounded-3xl p-5 text-left transition md:p-7 ${
          chosen === plus.key ? "grad-border glow" : "border border-line bg-panel"
        }`}
        style={{ ["--card-bg" as string]: "#17171d" }}
      >
        <span className="btn-grad inline-block rounded-full px-4 py-1.5 text-sm">Recommended for your first series</span>
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={`grid h-8 w-8 place-items-center rounded-full border ${chosen === plus.key ? "border-transparent bg-white text-ink" : "border-line"}`}>
              {chosen === plus.key && <IconCheck className="h-4 w-4" />}
            </span>
            <span className="font-display text-3xl font-extrabold">{plus.name}</span>
          </div>
          <div>
            <span className="font-display text-5xl font-extrabold">${plus.monthly}</span>
            <span className="text-muted">/month</span>
          </div>
        </div>
        <ul className="mt-5 space-y-3 text-[17px]">
          <li className="flex gap-3">
            <IconCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
            <span>
              {plus.credits.toLocaleString("en-US")} credits each month
              <span className="mt-1 block font-semibold">
                Enough for up to {Math.floor(plus.credits / PROJECT_CREDITS)} character + short-video projects.
              </span>
              <span className="mt-1 block text-sm text-muted">
                Each includes one character and one 10-second Seedance 2.6 Flash video, excluding retries.
              </span>
            </span>
          </li>
          <li className="flex gap-3"><IconCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" />Make cartoon characters, pictures and videos with sound</li>
          <li className="flex gap-3"><IconCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" />Prompt helper included</li>
          <li className="flex gap-3"><IconCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" />Save and download your creations</li>
        </ul>
      </button>

      <div className="mt-4 rounded-2xl border border-line bg-panel">
        <button onClick={() => setShowMakes((s) => !s)} className="flex w-full items-center justify-between px-5 py-4 font-display text-lg font-bold">
          What can I make with {plan.name}?
          <IconChevron className={`h-5 w-5 transition ${showMakes ? "rotate-180" : ""}`} />
        </button>
        {showMakes && (
          <ul className="space-y-2 px-5 pb-5 text-foreground/80">
            {makes(plan).map((m) => (
              <li key={m}>· {m}</li>
            ))}
            <li className="pt-1 text-sm text-muted">Each line is on its own; mix them any way you like.</li>
          </ul>
        )}
      </div>

      <div className="mt-7 text-sm font-bold uppercase tracking-[.18em] text-muted">Or start smaller</div>
      <div className="mt-3 space-y-3">
        {others.map((p) => (
          <button
            key={p.key}
            onClick={() => setChosen(p.key)}
            className={`flex w-full items-center justify-between rounded-2xl border px-5 py-4 text-left transition ${
              chosen === p.key ? "border-brand bg-brand/10" : "border-line bg-panel hover:border-white/20"
            }`}
          >
            <span className="flex items-center gap-4">
              <span className={`grid h-7 w-7 place-items-center rounded-full border ${chosen === p.key ? "border-transparent bg-white text-ink" : "border-line"}`}>
                {chosen === p.key && <IconCheck className="h-4 w-4" />}
              </span>
              <span>
                <span className="block font-display text-xl font-extrabold">{p.name}</span>
                <span className="text-muted">{p.credits.toLocaleString("en-US")} credits each month</span>
              </span>
            </span>
            <span>
              <span className="font-display text-2xl font-extrabold">${p.monthly}</span>
              <span className="text-muted">/month</span>
            </span>
          </button>
        ))}
      </div>

      <button onClick={start} disabled={busy} className="btn-grad mt-7 flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 font-display text-xl">
        {busy ? "Opening checkout…" : `Start creating · $${plan.monthly}/month →`}
      </button>
      {err && <p className="mt-3 text-center text-sm text-amber">{err}</p>}
      <p className="mt-3 text-center text-sm text-muted">Billed monthly. Renews until cancelled. Tax shown at checkout.</p>
      {!compact && (
        <div className="mt-5 flex justify-between px-4 font-semibold">
          {onBack ? <button onClick={onBack}>Back</button> : <Link href="/home">Back</Link>}
          <Link href="/plans#compare">Compare plans</Link>
        </div>
      )}
    </div>
  );
}

/** The paywall sheet that slides up whenever an action needs a plan or more credits. */
export function PlanSheet() {
  const { plansOpen, closePlans, plansReason, me } = useMe();
  if (!plansOpen) return null;
  const member = me?.signedIn && me.active;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm md:items-center" onClick={closePlans}>
      <div
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-line bg-[#111116] p-5 pb-8 md:rounded-3xl md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-display text-3xl font-extrabold">Choose your plan</h2>
        <p className="mb-6 mt-1 text-muted">{plansReason ?? "Pick a plan to start creating. Plans start at $9/month."}</p>
        {member && (
          <a href="/billing#packs" onClick={closePlans} className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-brand/40 bg-brand/10 p-4 font-semibold transition hover:border-pink/60">
            <span>Just need a few more? <span className="text-muted">Buy extra credits, no plan change.</span></span>
            <span className="shrink-0 text-brand">From $19 →</span>
          </a>
        )}
        <PlanPicker onBack={closePlans} />
      </div>
    </div>
  );
}
