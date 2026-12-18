import "server-only";
import { PLAN_BY_KEY, type PlanKey } from "./plans";
import { isOwner, LOCAL_USER, type SessionUser } from "./session";
import { balance, getStore, type Profile } from "./store";
import { AUTH_ENABLED } from "./supabase/env";

const ACTIVE = new Set(["active", "trialing"]);

export interface Me {
  signedIn: true;
  email: string | null;
  plan: PlanKey | null;
  planName: string | null;
  status: string | null;
  active: boolean;
  owner: boolean;
  credits: number;
  monthlyCredits: number;
  bonusCredits: number;
  renews: string | null;
  /** Set when the plan was cancelled and ends on this date instead of renewing. */
  endsAt: string | null;
  /** A scheduled switch to another plan (e.g. a downgrade at the renewal). */
  nextPlan: PlanKey | null;
  nextPlanName: string | null;
  nextPlanAt: string | null;
  onboarded: boolean;
  localDev: boolean;
}

/**
 * Local development without Stripe: ZIRA_DEV_PLAN=lite|starter|plus pretends the local user subscribed, and grants that
 * plan's credits once per calendar month, so the whole create flow can be tried for free.
 */
async function applyDevPlan(user: SessionUser, p: Profile): Promise<Profile> {
  const plan = process.env.ZIRA_DEV_PLAN as PlanKey | undefined;
  if (AUTH_ENABLED || user.id !== LOCAL_USER.id || !plan || !PLAN_BY_KEY[plan]) return p;
  const store = getStore();
  if (p.plan !== plan || p.subscription_status !== "active") {
    await store.updateProfile(p.id, { plan, subscription_status: "active" });
  }
  const month = new Date().toISOString().slice(0, 7);
  await store.grant(p.id, PLAN_BY_KEY[plan].credits, "monthly", true, "plan_grant", `dev:${plan}:${month}`);
  return store.profile(p.id, p.email);
}

export async function loadProfile(user: SessionUser): Promise<Profile> {
  const p = await getStore().profile(user.id, user.email);
  return applyDevPlan(user, p);
}

export function hasActivePlan(p: Profile) {
  return Boolean(p.plan && p.subscription_status && ACTIVE.has(p.subscription_status));
}

export function toMe(user: SessionUser, p: Profile): Me {
  return {
    signedIn: true,
    email: user.email,
    plan: p.plan,
    planName: p.plan ? PLAN_BY_KEY[p.plan].name : null,
    status: p.subscription_status,
    active: hasActivePlan(p),
    owner: isOwner(user),
    credits: balance(p),
    monthlyCredits: p.monthly_credits,
    bonusCredits: p.bonus_credits,
    renews: p.cancel_at ? null : p.current_period_end,
    endsAt: p.cancel_at,
    nextPlan: p.next_plan && !p.cancel_at ? p.next_plan : null,
    nextPlanName: p.next_plan && !p.cancel_at ? PLAN_BY_KEY[p.next_plan].name : null,
    nextPlanAt: p.next_plan && !p.cancel_at ? p.next_plan_at : null,
    onboarded: p.onboarded,
    localDev: !AUTH_ENABLED,
  };
}

export type AccessProblem = "plan" | "credits";

/** Can this user spend `cost` credits now? Owners always can and aren't charged. */
export function checkAccess(user: SessionUser, p: Profile, cost: number): AccessProblem | null {
  if (isOwner(user)) return null;
  if (!hasActivePlan(p)) return "plan";
  if (balance(p) < cost) return "credits";
  return null;
}
