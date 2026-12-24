import { NextResponse, type NextRequest } from "next/server";
import { hasActivePlan, loadProfile } from "@/lib/account";
import { appUrl, getStripe } from "@/lib/billing";
import { PACK_BY_KEY, PACK_MONTHS, type PackKey } from "@/lib/plans";
import { getSessionUser } from "@/lib/session";
import { getStore } from "@/lib/store";

/** Starts a one-time Stripe Checkout for a credit pack. The webhook adds the credits once it's paid. */
export async function POST(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ detail: "Billing isn't set up yet." }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ detail: "Please sign in.", code: "signin" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { pack?: string };
  const pack = PACK_BY_KEY[body.pack as PackKey];
  if (!pack) return NextResponse.json({ detail: "Unknown pack." }, { status: 400 });

  const p = await loadProfile(user);
  // Packs top up a plan; they aren't a way to use Zira without one.
  if (!hasActivePlan(p)) return NextResponse.json({ detail: "Credit packs are for members. Choose a plan first.", code: "plan" }, { status: 402 });

  let customer = p.stripe_customer_id;
  if (!customer) {
    const c = await stripe.customers.create({ email: user.email ?? undefined, metadata: { user_id: user.id, app: "zira" } });
    customer = c.id;
    await getStore().updateProfile(user.id, { stripe_customer_id: customer });
  }
  const base = appUrl(req);
  const meta = { app: "zira", pack: pack.key, user_id: user.id };
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer,
    client_reference_id: user.id,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: pack.price * 100,
        product_data: {
          name: `Zira ${pack.credits.toLocaleString("en-US")} credits`,
          description: `Extra credits, used after your monthly credits. They last ${PACK_MONTHS} months.`,
        },
      },
    }],
    metadata: meta,
    payment_intent_data: { metadata: meta },
    automatic_tax: { enabled: process.env.STRIPE_AUTOMATIC_TAX === "1" },
    ...(process.env.STRIPE_AUTOMATIC_TAX === "1" ? { customer_update: { address: "auto" as const } } : {}),
    success_url: `${base}/billing?pack=success`,
    cancel_url: `${base}/billing`,
  });
  return NextResponse.json({ url: session.url });
}
