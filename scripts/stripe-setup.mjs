#!/usr/bin/env node
// Creates (or reuses) Zira's plans in Stripe. Safe to run more than once. Use Zira's OWN Stripe account, not Reka's.
// Test first:  STRIPE_SECRET_KEY=sk_test_... node scripts/stripe-setup.mjs
import { createRequire } from "node:module";
const require = createRequire(new URL("../web/package.json", import.meta.url));
const Stripe = require("stripe");

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("Set STRIPE_SECRET_KEY (use an sk_test_ key while testing).");
  process.exit(1);
}
if (key.startsWith("sk_live_") && process.env.CONFIRM_LIVE !== "1") {
  console.error("That's a LIVE key. Re-run with CONFIRM_LIVE=1 if you really mean to create live prices.");
  process.exit(1);
}
const stripe = new Stripe(key);

// Keep in step with web/src/lib/plans.ts. Amounts in cents, billed monthly.
const PLANS = [
  { plan: "lite", name: "Zira Lite", credits: 120, amount: 900 },
  { plan: "starter", name: "Zira Starter", credits: 350, amount: 1900 },
  { plan: "plus", name: "Zira Plus", credits: 1200, amount: 5900 },
];

for (const p of PLANS) {
  const found = await stripe.products.search({ query: `metadata['zira_ai_plan']:'${p.plan}'` });
  const product =
    found.data[0] ??
    (await stripe.products.create({
      name: p.name,
      description: `${p.credits.toLocaleString("en-US")} credits each month`,
      metadata: { zira_ai_plan: p.plan },
    }));
  const lookup_key = `zira_ai_${p.plan}_monthly`;
  const existing = await stripe.prices.list({ lookup_keys: [lookup_key], active: true, limit: 1 });
  if (existing.data[0]?.unit_amount === p.amount) {
    console.log(`ok      ${lookup_key}  ${existing.data[0].id}`);
    continue;
  }
  const price = await stripe.prices.create({
    product: product.id,
    currency: "usd",
    unit_amount: p.amount,
    recurring: { interval: "month" },
    lookup_key,
    transfer_lookup_key: true,
  });
  console.log(`created ${lookup_key}  ${price.id}  $${(p.amount / 100).toFixed(2)}/month`);
}
console.log("\nNext: add a webhook endpoint for <your-app>/api/stripe/webhook with events");
console.log("checkout.session.completed, customer.subscription.created/updated/deleted/paused/resumed, invoice.paid,");
console.log("and put its signing secret in STRIPE_WEBHOOK_SECRET. Locally: stripe listen --forward-to localhost:3000/api/stripe/webhook");
console.log("In the customer portal settings, allow switching between the three Zira plans and make downgrades apply at period end.");
