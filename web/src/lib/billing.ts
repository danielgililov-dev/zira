import "server-only";
import Stripe from "stripe";
import { PLAN_BY_KEY, type PlanKey } from "./plans";

let _stripe: Stripe | null = null;
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  _stripe ??= new Stripe(key);
  return _stripe;
}

/** Prices are found by lookup key (created on first use by planPrice), so no price ids live in env vars. */
export function lookupKey(plan: PlanKey) {
  return `zira_ai_${plan}_monthly`;
}

/**
 * The monthly price for a plan. The first time (e.g. right after switching Stripe to live mode) it creates the
 * product and price itself, so there's no setup script to run. Prices come from PLANS in plans.ts.
 */
export async function planPrice(stripe: Stripe, plan: PlanKey): Promise<Stripe.Price> {
  const lookup_key = lookupKey(plan);
  const found = await stripe.prices.list({ lookup_keys: [lookup_key], active: true, limit: 1 });
  if (found.data[0]) return found.data[0];
  const p = PLAN_BY_KEY[plan];
  const products = await stripe.products.search({ query: `metadata['zira_ai_plan']:'${plan}'` });
  const product =
    products.data[0] ??
    (await stripe.products.create(
      { name: `Zira ${p.name}`, description: `${p.credits.toLocaleString("en-US")} credits each month`, metadata: { zira_ai_plan: plan } },
      { idempotencyKey: `zira-product-${plan}` },
    ));
  return stripe.prices.create(
    { product: product.id, currency: "usd", unit_amount: p.monthly * 100, recurring: { interval: "month" }, lookup_key, transfer_lookup_key: true },
    { idempotencyKey: `zira-price-${plan}-${p.monthly}` },
  );
}

export function planFromLookupKey(key: string | null | undefined): PlanKey | null {
  const m = /^zira_ai_(lite|starter|plus)_monthly$/.exec(key ?? "");
  return m && PLAN_BY_KEY[m[1] as PlanKey] ? (m[1] as PlanKey) : null;
}

export function appUrl(req: Request) {
  return process.env.NEXT_PUBLIC_APP_URL ?? new URL(req.url).origin;
}
