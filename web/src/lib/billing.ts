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

/** Prices are found by lookup key (created by scripts/stripe-setup.mjs), so no price ids live in env vars. */
export function lookupKey(plan: PlanKey) {
  return `zira_ai_${plan}_monthly`;
}

export function planFromLookupKey(key: string | null | undefined): PlanKey | null {
  const m = /^zira_ai_(lite|starter|plus)_monthly$/.exec(key ?? "");
  return m && PLAN_BY_KEY[m[1] as PlanKey] ? (m[1] as PlanKey) : null;
}

export function appUrl(req: Request) {
  return process.env.NEXT_PUBLIC_APP_URL ?? new URL(req.url).origin;
}
