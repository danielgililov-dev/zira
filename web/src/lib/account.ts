import "server-only";
import { PACK_BY_KEY, PACK_MONTHS, PLAN_BY_KEY, type PackKey, type PlanKey } from "./plans";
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
  /** When extra credits from packs run out (null: they don't). */
  bonusExpires: string | null;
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
  return applyDevPlan(user, await expireExtras(p));
}

/** Extra credits from packs last 12 months from the latest purchase; after that they're removed (once). */
async function expireExtras(p: Profile): Promise<Profile> {
  if (!p.bonus_expires_at || new Date(p.bonus_expires_at).getTime() > Date.now()) return p;
  const store = getStore();
  if (p.bonus_credits > 0) await store.grant(p.id, -p.bonus_credits, "bonus", false, "pack_expired", `expire:${p.id}:${p.bonus_expires_at}`);
  await store.updateProfile(p.id, { bonus_expires_at: null });
  return store.profile(p.id, p.email);
}

/** A paid credit pack: adds its credits (once per payment) and restarts the 12-month clock. */
export async function grantPack(userId: string, pack: PackKey, ref: string) {
  const def = PACK_BY_KEY[pack];
  if (!def) throw new Error(`unknown pack ${pack}`);
  const store = getStore();
  await store.grant(userId, def.credits, "bonus", false, "credit_pack", ref);
  const until = new Date();
  until.setMonth(until.getMonth() + PACK_MONTHS);
  await store.updateProfile(userId, { bonus_expires_at: until.toISOString() });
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
    bonusExpires: p.bonus_credits > 0 ? p.bonus_expires_at : null,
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
