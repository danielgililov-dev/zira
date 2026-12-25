"use client";

import { useCallback, useEffect, useState } from "react";
import { post } from "@/lib/client";
import { CREDIT_PACKS, PACK_MONTHS, PLAN_BY_KEY, PLANS, type PackKey, type PlanKey } from "@/lib/plans";
import { Coin, IconCheck } from "./Icons";
import { useMe } from "./MeProvider";
import { PlanPicker } from "./PlanPicker";

const day = (d: string | number | null | undefined) =>
  d ? new Date(typeof d === "number" ? d * 1000 : d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";
const money = (cents: number, currency = "usd") => (cents / 100).toLocaleString("en-US", { style: "currency", currency: currency.toUpperCase() });

type Preview = { kind: "upgrade" | "downgrade" | "same"; amountDue: number; currency?: string; extraCredits?: number; at?: number };
type Dialog = { type: "plan"; plan: PlanKey; preview: Preview | null } | { type: "cancel" };

export function BillingView() {
  const { me, refresh } = useMe();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  /** Credits from an upgrade arrive with Stripe's payment webhook, a few seconds later. */
  const pollForCredits = useCallback(() => {
    const t = setInterval(refresh, 2500);
    setTimeout(() => clearInterval(t), 15000);
  }, [refresh]);

  const openPlan = useCallback(async (plan: PlanKey) => {
    setErr(null);
    setDialog({ type: "plan", plan, preview: null });
    try {
      const preview = await post<Preview>("/api/billing/change", { action: "preview", plan });
      setDialog((d) => (d?.type === "plan" && d.plan === plan ? { ...d, preview } : d));
    } catch (e) {
      setDialog(null);
      setErr((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("checkout") === "success") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time message after returning from Stripe
      setNotice("You're subscribed. Your credits will appear in a few seconds.");
      pollForCredits();
    }
    if (q.get("pack") === "success") {
      setNotice("Thanks! Your extra credits will appear in a few seconds.");
      window.history.replaceState(null, "", "/billing");
      pollForCredits();
    }
  }, [pollForCredits]);

  // Arriving from the plan picker while already subscribed: open the confirmation for that plan.
  const wanted = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("change") : null;
  useEffect(() => {
    if (!me?.signedIn || !me.active || !wanted || !(wanted in PLAN_BY_KEY)) return;
    window.history.replaceState(null, "", "/billing");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time: open the dialog for the plan named in the link
    if (wanted !== me.plan || me.nextPlan || me.endsAt) void openPlan(wanted as PlanKey);
  }, [me, wanted, openPlan]);

  if (!me) return <div className="h-64 animate-pulse rounded-3xl bg-panel" />;
  if (!me.signedIn) return null;

  const run = async (key: string, body: object, done: string) => {
    setBusy(key);
    setErr(null);
    try {
      const r = await post<{ ok: boolean; payUrl: string | null }>("/api/billing/change", body);
      setDialog(null);
      if (r.payUrl) {
        setNotice("Your bank needs you to confirm this payment. Finish it on the page that just opened; your upgrade applies as soon as it's paid.");
        window.open(r.payUrl, "_blank", "noopener");
        pollForCredits();
      } else {
        setNotice(done);
      }
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const portal = async () => {
    setBusy("portal");
    setErr(null);
    try {
      const { url } = await post<{ url: string }>("/api/billing/portal", {});
      window.location.href = url;
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  };

  const buyPack = async (pack: PackKey) => {
    setBusy(`pack:${pack}`);
    setErr(null);
    try {
      const { url } = await post<{ url: string }>("/api/billing/pack", { pack });
      window.location.assign(url);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  };

  const current = me.plan ? PLAN_BY_KEY[me.plan] : null;
  const manage = me.active && me.billing && current;

  return (
    <div className="space-y-6">
      {notice && <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-emerald-300">{notice}</div>}
      <div className="rounded-3xl border border-line bg-panel p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm text-muted">Your plan</div>
            <div className="font-display text-3xl font-extrabold">{me.planName ?? "No plan"}</div>
            {me.status && <div className="mt-1 text-sm capitalize text-muted">{me.status.replace("_", " ")}{me.endsAt ? ` · ends ${day(me.endsAt)}` : me.renews && ` · renews ${day(me.renews)}`}</div>}
          </div>
          <div className="text-right">
            <div className="text-sm text-muted">Credits</div>
            <div className="flex items-center gap-2 font-display text-4xl font-extrabold"><Coin className="h-8 w-8" />{me.credits.toLocaleString("en-US")}</div>
          </div>
        </div>

        {manage && me.endsAt && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/40 bg-amber/10 p-4">
            <span>Your plan ends on <strong>{day(me.endsAt)}</strong>. You won&apos;t be charged again.</span>
            <button onClick={() => run("reactivate", { action: "reactivate" }, "Your plan will keep renewing.")} disabled={!!busy} className="btn-grad rounded-xl px-4 py-2 font-semibold">
              {busy === "reactivate" ? "Saving…" : "Keep my plan"}
            </button>
          </div>
        )}
        {manage && !me.endsAt && me.nextPlanName && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/40 bg-amber/10 p-4">
            <span>Switches to <strong>{me.nextPlanName}</strong> on <strong>{day(me.nextPlanAt)}</strong>.</span>
            <button onClick={() => run("keep", { action: "keep" }, `You'll stay on ${current.name}.`)} disabled={!!busy} className="rounded-xl border border-line px-4 py-2 font-semibold hover:bg-white/5">
              {busy === "keep" ? "Saving…" : `Stay on ${current.name}`}
            </button>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-[#1f1f26] p-4">
            <div className="text-muted">Monthly credits</div>
            <div className="mt-1 text-xl font-bold">{me.monthlyCredits}{me.plan && <span className="text-sm font-normal text-muted"> / {PLAN_BY_KEY[me.plan].credits}</span>}</div>
            <div className="mt-1 text-xs text-muted">Refresh every billing month</div>
          </div>
          <div className="rounded-2xl bg-[#1f1f26] p-4">
            <div className="text-muted">Extra credits</div>
            <div className="mt-1 text-xl font-bold">{me.bonusCredits}</div>
            <div className="mt-1 text-xs text-muted">{me.bonusExpires ? `From credit packs · last until ${day(me.bonusExpires)}` : "From credit packs and refunds · used after monthly credits"}</div>
          </div>
        </div>
        {err && <p className="mt-3 text-sm text-amber">{err}</p>}
        {me.owner && <p className="mt-3 text-sm text-amber">Owner account: you can create without a plan and aren&apos;t charged credits.</p>}
      </div>

      {manage && (
        <div id="packs" className="scroll-mt-6 rounded-3xl border border-line bg-panel p-6">
          <h2 className="font-display text-2xl font-extrabold">Buy extra credits</h2>
          <p className="mt-1 text-sm text-muted">
            A one-time top-up, no subscription change. Used after your monthly credits and kept for {PACK_MONTHS} months.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {CREDIT_PACKS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => buyPack(p.key)}
                disabled={!!busy}
                className={`relative flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition hover:border-pink/60 disabled:opacity-60 sm:block sm:p-4 ${"best" in p && p.best ? "border-brand/60 bg-brand/10" : "border-line bg-[#1f1f26]"}`}
              >
                {"best" in p && p.best && <span className="absolute -top-2.5 right-3 rounded-full bg-gradient-to-r from-brand to-pink px-2.5 py-0.5 text-[11px] font-bold text-ink">Popular</span>}
                <div className="flex items-baseline gap-2 sm:block">
                  <div className="flex items-center gap-1.5 font-display text-2xl font-extrabold"><Coin className="h-5 w-5" />{p.credits.toLocaleString("en-US")}</div>
                  <div className="text-sm text-muted sm:mt-1">credits</div>
                </div>
                <div className="font-display text-xl font-bold sm:mt-3">{busy === `pack:${p.key}` ? "Opening…" : `$${p.price}`}</div>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Making a lot every month? Upgrading your plan below gives you more credits for your money.</p>
        </div>
      )}

      {manage && (
        <div className="rounded-3xl border border-line bg-panel p-6">
          <h2 className="font-display text-2xl font-extrabold">Change plan</h2>
          <p className="mt-1 text-sm text-muted">Upgrades start right away. Downgrades start at your next renewal.</p>
          <div className="mt-5 space-y-5">
            {PLANS.map((p) => {
              const isCurrent = p.key === me.plan;
              const isNext = p.key === me.nextPlan && !me.endsAt;
              return (
                <button
                  key={p.key}
                  onClick={() => openPlan(p.key)}
                  disabled={!!busy || (isCurrent && !me.nextPlan && !me.endsAt) || isNext}
                  className={`relative flex w-full items-center justify-between rounded-2xl px-5 py-4 text-left transition ${
                    p.key === "plus"
                      ? "grad-border glow hover:brightness-110"
                      : p.key === "starter"
                        ? `border-2 ${isCurrent ? "border-brand bg-brand/10" : "border-brand/60 bg-brand/[.06] hover:border-brand"}`
                        : `border ${isCurrent ? "border-brand bg-brand/10" : "border-line hover:border-white/20 disabled:hover:border-line"}`
                  }`}
                  style={p.key === "plus" ? { ["--card-bg" as string]: "#1a1424" } : undefined}
                >
                  {p.key === "plus" && (
                    <span className="btn-grad absolute -top-3 right-5 rounded-full px-3 py-1 font-sans text-xs">Best value</span>
                  )}
                  {p.key === "starter" && (
                    <span className="absolute -top-3 right-5 rounded-full bg-brand px-3 py-1 font-sans text-xs font-bold text-white">Most popular</span>
                  )}
                  <span className="flex items-center gap-4">
                    <span className={`grid h-7 w-7 place-items-center rounded-full border ${isCurrent ? "border-transparent bg-white text-ink" : "border-line"}`}>
                      {isCurrent && <IconCheck className="h-4 w-4" />}
                    </span>
                    <span>
                      <span className="flex items-center gap-2 font-display text-xl font-extrabold">
                        {p.name}
                        {isCurrent && <span className="rounded-full bg-white/10 px-2 py-0.5 font-sans text-xs font-semibold">Current</span>}
                        {isNext && <span className="rounded-full bg-amber/20 px-2 py-0.5 font-sans text-xs font-semibold text-amber">From {day(me.nextPlanAt)}</span>}
                      </span>
                      <span className="text-sm text-muted">{p.credits.toLocaleString("en-US")} credits each month</span>
                    </span>
                  </span>
                  <span>
                    <span className="font-display text-2xl font-extrabold">${p.monthly}</span>
                    <span className="text-muted">/month</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
            <button onClick={portal} disabled={!!busy} className="font-semibold text-muted hover:text-foreground">
              {busy === "portal" ? "Opening…" : "Payment method & invoices →"}
            </button>
            {!me.endsAt && (
              <button onClick={() => setDialog({ type: "cancel" })} disabled={!!busy} className="font-semibold text-muted hover:text-red-400">
                Cancel plan
              </button>
            )}
          </div>
        </div>
      )}

      {!me.active && (
        <div>
          <h2 className="mb-4 font-display text-2xl font-extrabold">Choose a plan</h2>
          <PlanPicker compact />
        </div>
      )}

      {dialog && current && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm md:items-center" onClick={() => !busy && setDialog(null)}>
          <div className="w-full max-w-md rounded-t-3xl border border-line bg-[#111116] p-6 md:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            {dialog.type === "cancel" ? (
              <>
                <h3 className="font-display text-2xl font-extrabold">Cancel {current.name}?</h3>
                <ul className="mt-3 space-y-2 text-foreground/80">
                  <li>· You keep {current.name} and your credits until <strong>{day(me.renews)}</strong>.</li>
                  <li>· After that you won&apos;t be charged, and unused monthly credits expire.</li>
                  <li>· Bonus credits stay on your account.</li>
                </ul>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <button onClick={() => setDialog(null)} disabled={!!busy} className="btn-grad rounded-2xl py-3 font-semibold">Keep my plan</button>
                  <button onClick={() => run("cancel", { action: "cancel" }, `Cancelled. ${current.name} stays active until ${day(me.renews)}.`)} disabled={!!busy} className="rounded-2xl border border-red-400/50 py-3 font-semibold text-red-300 hover:bg-red-400/10">
                    {busy === "cancel" ? "Cancelling…" : "Cancel plan"}
                  </button>
                </div>
              </>
            ) : (
              <PlanDialog
                from={current.key}
                to={dialog.plan}
                preview={dialog.preview}
                renews={me.renews}
                busy={busy === "change"}
                onCancel={() => setDialog(null)}
                onConfirm={(done) => run("change", { action: "change", plan: dialog.plan }, done)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PlanDialog({ from, to, preview, renews, busy, onCancel, onConfirm }: {
  from: PlanKey; to: PlanKey; preview: Preview | null; renews: string | null; busy: boolean;
  onCancel: () => void; onConfirm: (doneMessage: string) => void;
}) {
  const a = PLAN_BY_KEY[from];
  const b = PLAN_BY_KEY[to];
  if (!preview) {
    return (
      <>
        <h3 className="font-display text-2xl font-extrabold">Switch to {b.name}</h3>
        <div className="mt-4 h-20 animate-pulse rounded-2xl bg-panel" />
      </>
    );
  }
  let title: string, lines: React.ReactNode[], cta: string, done: string;
  if (preview.kind === "upgrade") {
    title = `Upgrade to ${b.name}`;
    lines = [
      <>You pay <strong>{money(preview.amountDue, preview.currency)}</strong> today, for the rest of this month.</>,
      <>You get <strong>+{(preview.extraCredits ?? 0).toLocaleString("en-US")} credits</strong> right away.</>,
      <>From {day(renews)}: ${b.monthly}/month for {b.credits.toLocaleString("en-US")} credits.</>,
    ];
    cta = `Pay ${money(preview.amountDue, preview.currency)} and upgrade`;
    done = `You're on ${b.name}. Your extra credits will appear in a few seconds.`;
  } else if (preview.kind === "downgrade") {
    title = `Switch to ${b.name}`;
    lines = [
      <>You keep {a.name} and your credits until <strong>{day(preview.at ?? renews)}</strong>.</>,
      <>Then you move to {b.name}: ${b.monthly}/month for {b.credits.toLocaleString("en-US")} credits.</>,
      <>Nothing is charged today.</>,
    ];
    cta = `Switch on ${day(preview.at ?? renews)}`;
    done = `Done. You'll switch to ${b.name} on ${day(preview.at ?? renews)}.`;
  } else {
    title = `Stay on ${b.name}`;
    lines = [<>Your plan keeps renewing as {b.name}: ${b.monthly}/month.</>];
    cta = `Stay on ${b.name}`;
    done = `You'll stay on ${b.name}.`;
  }
  return (
    <>
      <h3 className="font-display text-2xl font-extrabold">{title}</h3>
      <ul className="mt-3 space-y-2 text-foreground/80">{lines.map((l, i) => <li key={i}>· {l}</li>)}</ul>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button onClick={onCancel} disabled={busy} className="rounded-2xl border border-line py-3 font-semibold hover:bg-white/5">Back</button>
        <button onClick={() => onConfirm(done)} disabled={busy} className="btn-grad rounded-2xl py-3 font-semibold">{busy ? "Working…" : cta}</button>
      </div>
      {preview.kind === "upgrade" && <p className="mt-3 text-center text-xs text-muted">Charged to your card on file.</p>}
    </>
  );
}
