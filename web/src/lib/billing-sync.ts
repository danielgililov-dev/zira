import "server-only";
import type Stripe from "stripe";
import { planFromLookupKey } from "./billing";
import type { PlanKey } from "./plans";
import { getStore, type Profile } from "./store";

export async function userFor(customer: string, metaUser?: string | null): Promise<Profile> {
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
export async function syncSubscription(stripe: Stripe, sub: Stripe.Subscription, fallbackUserId?: string | null) {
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
