import { NextResponse, type NextRequest } from "next/server";
import { loadProfile, hasActivePlan } from "@/lib/account";
import { appUrl, getStripe, lookupKey } from "@/lib/billing";
import { PLAN_BY_KEY, type PlanKey } from "@/lib/plans";
import { getSessionUser } from "@/lib/session";
import { getStore } from "@/lib/store";

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ detail: "Billing isn't set up yet (STRIPE_SECRET_KEY missing)." }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ detail: "Please sign in.", code: "signin" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { plan?: string; next?: string };
  const plan = body.plan as PlanKey;
  if (!PLAN_BY_KEY[plan]) return NextResponse.json({ detail: "Unknown plan." }, { status: 400 });
  const next = typeof body.next === "string" && body.next.startsWith("/") && !body.next.startsWith("//") ? body.next : "/create";

  const store = getStore();
  const p = await loadProfile(user);
  const base = appUrl(req);

  // Already subscribed: changing plan or cancelling happens in Stripe's customer portal.
  if (p.stripe_customer_id && hasActivePlan(p)) {
    const portal = await stripe.billingPortal.sessions.create({ customer: p.stripe_customer_id, return_url: `${base}/billing` });
    return NextResponse.json({ url: portal.url });
  }

  let customer = p.stripe_customer_id;
  if (!customer) {
    const c = await stripe.customers.create({ email: user.email ?? undefined, metadata: { user_id: user.id, app: "zira" } });
    customer = c.id;
    await store.updateProfile(user.id, { stripe_customer_id: customer });
  }

  const prices = await stripe.prices.list({ lookup_keys: [lookupKey(plan)], active: true, limit: 1 });
  const price = prices.data[0];
  if (!price) return NextResponse.json({ detail: "This plan isn't available yet (run scripts/stripe-setup.mjs)." }, { status: 503 });

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: user.id,
    line_items: [{ price: price.id, quantity: 1 }],
    allow_promotion_codes: true,
    automatic_tax: { enabled: process.env.STRIPE_AUTOMATIC_TAX === "1" },
    ...(process.env.STRIPE_AUTOMATIC_TAX === "1" ? { customer_update: { address: "auto" as const } } : {}),
    subscription_data: { metadata: { user_id: user.id, app: "zira" } },
    success_url: `${base}${next}${next.includes("?") ? "&" : "?"}checkout=success`,
    cancel_url: `${base}/plans?checkout=cancelled`,
  });
  return NextResponse.json({ url: session.url });
}
