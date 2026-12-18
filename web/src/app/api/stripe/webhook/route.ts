import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { alert } from "@/lib/alert";
import { getStripe, planFromLookupKey } from "@/lib/billing";
import { PLAN_BY_KEY, type PlanKey } from "@/lib/plans";
import { getStore, type Profile } from "@/lib/store";

async function userFor(customer: string, metaUser?: string | null): Promise<Profile> {
  const store = getStore();
  if (metaUser) return store.profile(metaUser, null);
  const p = await store.profileByCustomer(customer);
  if (!p) throw new Error(`no user for customer ${customer}`);
  return p;
}

const iso = (t: number | null | undefined) => (t ? new Date(t * 1000).toISOString() : null);

/** The next plan a subscription schedule will switch to (the portal schedules downgrades for the renewal). */
async function scheduledChange(stripe: Stripe, sub: Stripe.Subscription, current: PlanKey | null) {
  if (!sub.schedule) return { next_plan: null, next_plan_at: null };
  const id = typeof sub.schedule === "string" ? sub.schedule : sub.schedule.id;
  const sched = await stripe.subscriptionSchedules.retrieve(id, { expand: ["phases.items.price"] });
  const now = Math.floor(Date.now() / 1000);
  for (const phase of sched.phases) {
    if (phase.start_date <= now) continue;
    const price = phase.items[0]?.price;
    const plan = planFromLookupKey(typeof price === "object" && price && "lookup_key" in price ? price.lookup_key : null);
    if (plan && plan !== current) return { next_plan: plan, next_plan_at: iso(phase.start_date) };
  }
  return { next_plan: null, next_plan_at: null };
}

/** Mirrors the subscription's plan and status onto the profile. Credits are added by invoice.paid only. */
async function syncSubscription(stripe: Stripe, sub: Stripe.Subscription, fallbackUserId?: string | null) {
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const p = await userFor(customer, sub.metadata?.user_id || fallbackUserId);
  const item = sub.items.data[0];
  const plan = planFromLookupKey(item?.price.lookup_key);
  const periodEnd = item?.current_period_end ?? null;
  // The portal's "cancel" sets cancel_at to the period end; older flows set cancel_at_period_end instead.
  const endsAt = sub.cancel_at ?? (sub.cancel_at_period_end ? periodEnd : null);
  const change = sub.status === "canceled" ? { next_plan: null, next_plan_at: null } : await scheduledChange(stripe, sub, plan);
  await getStore().updateProfile(p.id, {
    ...(plan ? { plan } : {}),
    stripe_customer_id: customer,
    stripe_subscription_id: sub.id,
    subscription_status: sub.status,
    current_period_end: iso(periodEnd),
    cancel_at: iso(endsAt),
    ...change,
  });
}

/**
 * A paid invoice gives the month's credits:
 * - new subscription or renewal: the monthly bucket is set to the plan's credits (unused monthly credits expire);
 * - upgrade: tops up the difference between the new plan and the plan this month was granted for.
 *   Downgrades take effect at the next renewal, so switching plans back and forth can't refill credits.
 */
async function grantForInvoice(stripe: Stripe, inv: Stripe.Invoice) {
  const subRef = inv.parent?.subscription_details?.subscription;
  if (!subRef || inv.amount_paid <= 0 && inv.billing_reason !== "subscription_create") return;
  const sub = typeof subRef === "string" ? await stripe.subscriptions.retrieve(subRef) : subRef;
  const plan = planFromLookupKey(sub.items.data[0]?.price.lookup_key);
  if (!plan) throw new Error(`invoice ${inv.id}: subscription has no Zira plan price`);
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const p = await userFor(customer, sub.metadata?.user_id);
  const store = getStore();
  const credits = PLAN_BY_KEY[plan].credits;
  const ref = `invoice:${inv.id}`;

  if (inv.billing_reason === "subscription_update") {
    const before = p.granted_plan ? PLAN_BY_KEY[p.granted_plan].credits : 0;
    if (credits > before) {
      await store.grant(p.id, credits - before, "monthly", false, "plan_upgrade", ref);
      await store.updateProfile(p.id, { granted_plan: plan });
    }
    return;
  }
  await store.grant(p.id, credits, "monthly", true, "plan_grant", ref);
  await store.updateProfile(p.id, { granted_plan: plan, plan });
}

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return NextResponse.json({ detail: "Billing isn't set up." }, { status: 503 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ detail: "Bad signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object;
        if (s.mode === "subscription" && s.subscription) {
          const subId = typeof s.subscription === "string" ? s.subscription : s.subscription.id;
          await syncSubscription(stripe, await stripe.subscriptions.retrieve(subId), s.client_reference_id);
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed":
        await syncSubscription(stripe, event.data.object);
        break;
      // A plan change scheduled for the renewal (or one undone) lives on the schedule, not the subscription.
      case "subscription_schedule.created":
      case "subscription_schedule.updated":
      case "subscription_schedule.released":
      case "subscription_schedule.canceled": {
        const s = event.data.object;
        const subId = s.subscription ?? s.released_subscription;
        if (subId) await syncSubscription(stripe, await stripe.subscriptions.retrieve(typeof subId === "string" ? subId : subId.id));
        break;
      }
      case "invoice.paid":
        await grantForInvoice(stripe, event.data.object);
        break;
    }
  } catch (e) {
    console.error("stripe webhook", event.type, e);
    await alert("stripe-sync", `A Stripe event (${event.type}) couldn't be applied. Stripe will retry. ${String(e).slice(0, 200)}`);
    return NextResponse.json({ detail: "Sync failed; Stripe will retry." }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
