import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { loadProfile } from "@/lib/account";
import { getStripe, lookupKey, planFromLookupKey } from "@/lib/billing";
import { syncSubscription } from "@/lib/billing-sync";
import { PLAN_BY_KEY, type PlanKey } from "@/lib/plans";
import { getSessionUser } from "@/lib/session";

/**
 * Plan changes made on Zira itself (the Stripe portal stays for card and invoices):
 * - preview: what an upgrade would charge today;
 * - change: upgrade now (prorated charge, applied only once paid) or downgrade at the renewal;
 * - cancel / reactivate: end at the period end, or undo that;
 * - keep: drop a scheduled downgrade.
 * Always works from the live Stripe subscription, never from what the database last saw.
 */
type Action = "preview" | "change" | "cancel" | "reactivate" | "keep";
const LIVE = new Set(["active", "trialing", "past_due"]);
const fail = (detail: string, status = 400) => NextResponse.json({ detail }, { status });

async function priceFor(stripe: Stripe, plan: PlanKey) {
  const prices = await stripe.prices.list({ lookup_keys: [lookupKey(plan)], active: true, limit: 1 });
  const price = prices.data[0];
  if (!price) throw new Error(`No active price for ${plan}`);
  return price.id;
}

async function dropSchedule(stripe: Stripe, sub: Stripe.Subscription) {
  if (!sub.schedule) return;
  const id = typeof sub.schedule === "string" ? sub.schedule : sub.schedule.id;
  await stripe.subscriptionSchedules.release(id);
}

/** A cancel can be stored either way; clear both. */
async function clearCancel(stripe: Stripe, sub: Stripe.Subscription) {
  // Stripe accepts only one of the two per request.
  if (sub.cancel_at_period_end) await stripe.subscriptions.update(sub.id, { cancel_at_period_end: false });
  else if (sub.cancel_at) await stripe.subscriptions.update(sub.id, { cancel_at: "" });
}

export async function POST(req: NextRequest) {
  try {
    return await handle(req);
  } catch (e) {
    console.error("billing change", e);
    const msg = (e as { type?: string; message?: string }).type === "StripeCardError" ? (e as Error).message : "Something went wrong changing your plan. Refresh to see your current plan before trying again.";
    return fail(msg, 502);
  }
}

async function handle(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe) return fail("Billing isn't set up yet.", 503);
  const user = await getSessionUser();
  if (!user) return fail("Please sign in.", 401);

  const body = (await req.json().catch(() => ({}))) as { action?: Action; plan?: string };
  const action = body.action;
  const p = await loadProfile(user);
  if (!p.stripe_subscription_id || !p.stripe_customer_id) return fail("You don't have a subscription yet.");

  let sub = await stripe.subscriptions.retrieve(p.stripe_subscription_id);
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  if (customer !== p.stripe_customer_id) return fail("This subscription doesn't belong to your account.", 403);
  if (!LIVE.has(sub.status)) return fail("Your subscription isn't active. Choose a plan to start again.");

  const item = sub.items.data[0];
  const current = planFromLookupKey(item?.price.lookup_key);
  if (!item || !current) return fail("Your subscription has an unknown plan. Please contact support.", 409);
  const periodEnd = item.current_period_end;

  const target = body.plan as PlanKey;
  const needsPlan = action === "preview" || action === "change";
  if (needsPlan && !PLAN_BY_KEY[target]) return fail("Unknown plan.");
  const upgrade = needsPlan && PLAN_BY_KEY[target].credits > PLAN_BY_KEY[current].credits;

  if (action === "preview") {
    if (!upgrade) return NextResponse.json({ kind: target === current ? "same" : "downgrade", at: periodEnd, amountDue: 0 });
    const inv = await stripe.invoices.createPreview({
      customer,
      subscription: sub.id,
      subscription_details: { items: [{ id: item.id, price: await priceFor(stripe, target) }], proration_behavior: "always_invoice" },
    });
    const granted = p.granted_plan ? PLAN_BY_KEY[p.granted_plan].credits : PLAN_BY_KEY[current].credits;
    return NextResponse.json({
      kind: "upgrade",
      amountDue: inv.amount_due,
      currency: inv.currency,
      extraCredits: Math.max(0, PLAN_BY_KEY[target].credits - granted),
    });
  }

  let payUrl: string | null = null;
  switch (action) {
    case "cancel":
      await dropSchedule(stripe, sub); // a scheduled downgrade means nothing once the plan ends
      await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
      break;
    case "reactivate":
      await clearCancel(stripe, sub);
      break;
    case "keep":
      await dropSchedule(stripe, sub);
      break;
    case "change": {
      await clearCancel(stripe, sub); // choosing a plan means staying
      if (target === current) {
        await dropSchedule(stripe, sub);
        break;
      }
      const price = await priceFor(stripe, target);
      if (upgrade) {
        await dropSchedule(stripe, sub);
        // pending_if_incomplete: the new plan applies only once the prorated invoice is paid.
        const updated = await stripe.subscriptions.update(sub.id, {
          items: [{ id: item.id, price }],
          proration_behavior: "always_invoice",
          payment_behavior: "pending_if_incomplete",
          expand: ["latest_invoice"],
        });
        if (updated.pending_update) {
          const inv = updated.latest_invoice as Stripe.Invoice | null;
          payUrl = inv?.hosted_invoice_url ?? null;
          if (!payUrl) return fail("Your bank didn't approve the payment. Update your card and try again.", 402);
        }
      } else {
        // Downgrade: keep this plan until the renewal, then switch (same as the Stripe portal does).
        sub = await stripe.subscriptions.retrieve(sub.id);
        const schedId = sub.schedule
          ? typeof sub.schedule === "string" ? sub.schedule : sub.schedule.id
          : (await stripe.subscriptionSchedules.create({ from_subscription: sub.id })).id;
        const sched = await stripe.subscriptionSchedules.retrieve(schedId);
        const now = sched.current_phase ?? { start_date: sched.phases[0].start_date, end_date: sched.phases[0].end_date };
        await stripe.subscriptionSchedules.update(schedId, {
          end_behavior: "release",
          proration_behavior: "none",
          phases: [
            { items: [{ price: item.price.id, quantity: 1 }], start_date: now.start_date, end_date: now.end_date },
            { items: [{ price, quantity: 1 }], duration: { interval: "month", interval_count: 1 } },
          ],
        });
      }
      break;
    }
    default:
      return fail("Unknown action.");
  }

  // Update the profile now so the page is right on reload; the webhook will confirm the same state.
  await syncSubscription(stripe, await stripe.subscriptions.retrieve(sub.id), user.id);
  return NextResponse.json({ ok: true, payUrl });
}
