import { NextResponse, type NextRequest } from "next/server";
import { loadProfile } from "@/lib/account";
import { appUrl, getStripe } from "@/lib/billing";
import { getSessionUser } from "@/lib/session";

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ detail: "Billing isn't set up yet." }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ detail: "Please sign in." }, { status: 401 });
  const p = await loadProfile(user);
  if (!p.stripe_customer_id) return NextResponse.json({ detail: "No subscription yet." }, { status: 400 });
  const portal = await stripe.billingPortal.sessions.create({ customer: p.stripe_customer_id, return_url: `${appUrl(req)}/billing` });
  return NextResponse.json({ url: portal.url });
}
