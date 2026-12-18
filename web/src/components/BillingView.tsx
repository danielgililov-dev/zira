"use client";

import { useEffect, useState } from "react";
import { post } from "@/lib/client";
import { PLAN_BY_KEY } from "@/lib/plans";
import { Coin } from "./Icons";
import { useMe } from "./MeProvider";
import { PlanPicker } from "./PlanPicker";

export function BillingView() {
  const { me, refresh } = useMe();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("checkout") === "success") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time message after returning from Stripe
      setNotice("You're subscribed. Your credits will appear in a few seconds.");
      const t = setInterval(refresh, 2500);
      setTimeout(() => clearInterval(t), 15000);
      return () => clearInterval(t);
    }
  }, [refresh]);

  if (!me) return <div className="h-64 animate-pulse rounded-3xl bg-panel" />;
  if (!me.signedIn) return null;

  const portal = async () => {
    setBusy(true);
    setErr(null);
    try {
      const { url } = await post<{ url: string }>("/api/billing/portal", {});
      window.location.href = url;
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {notice && <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-emerald-300">{notice}</div>}
      <div className="rounded-3xl border border-line bg-panel p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm text-muted">Your plan</div>
            <div className="font-display text-3xl font-extrabold">{me.planName ?? "No plan"}</div>
            {me.status && <div className="mt-1 text-sm capitalize text-muted">{me.status.replace("_", " ")}{me.endsAt ? ` · ends ${new Date(me.endsAt).toLocaleDateString()}` : me.renews && ` · renews ${new Date(me.renews).toLocaleDateString()}`}</div>}
            {me.nextPlanName && me.nextPlanAt && (
              <div className="mt-1 text-sm text-amber">Switches to {me.nextPlanName} on {new Date(me.nextPlanAt).toLocaleDateString()}</div>
            )}
          </div>
          <div className="text-right">
            <div className="text-sm text-muted">Credits</div>
            <div className="flex items-center gap-2 font-display text-4xl font-extrabold"><Coin className="h-8 w-8" />{me.credits.toLocaleString("en-US")}</div>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-[#1f1f26] p-4">
            <div className="text-muted">Monthly credits</div>
            <div className="mt-1 text-xl font-bold">{me.monthlyCredits}{me.plan && <span className="text-sm font-normal text-muted"> / {PLAN_BY_KEY[me.plan].credits}</span>}</div>
            <div className="mt-1 text-xs text-muted">Refresh every billing month</div>
          </div>
          <div className="rounded-2xl bg-[#1f1f26] p-4">
            <div className="text-muted">Bonus credits</div>
            <div className="mt-1 text-xl font-bold">{me.bonusCredits}</div>
            <div className="mt-1 text-xs text-muted">Welcome gift and refunds · never expire</div>
          </div>
        </div>
        {me.active && me.billing && (
          <button onClick={portal} disabled={busy} className="mt-5 w-full rounded-2xl border border-line py-3.5 font-semibold hover:bg-white/5">
            {busy ? "Opening…" : "Change plan, payment method or cancel"}
          </button>
        )}
        {err && <p className="mt-3 text-sm text-amber">{err}</p>}
        {me.owner && <p className="mt-3 text-sm text-amber">Owner account: you can create without a plan and aren&apos;t charged credits.</p>}
      </div>
      {!me.active && (
        <div>
          <h2 className="mb-4 font-display text-2xl font-extrabold">Choose a plan</h2>
          <PlanPicker compact />
        </div>
      )}
    </div>
  );
}
