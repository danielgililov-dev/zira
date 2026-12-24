#!/usr/bin/env node
// Prints every tool's credit price and its worst-case margin on each plan; exits 1 if any is under 70%.
// Run: node scripts/check-margins.mjs   (no network, no paid calls)
process.removeAllListeners("warning");
const P = await import(new URL("../web/src/lib/plans.ts", import.meta.url).href).catch((e) => {
  console.error("Needs Node 22.6+ (it imports the .ts file directly).", e.message);
  process.exit(2);
});
const rows = [
  ["Character sheet", P.CHARACTER_CREDITS, P.COSTS.characterSheet],
  ...Object.entries(P.IMAGE_MODELS).flatMap(([k, m]) =>
    P.imageSizes(k).map((size) => [`${m.label} ${size}`, P.imageCredits(k, size), P.imageCost(k, size)])),
  ...Object.entries(P.VIDEO_MODELS).flatMap(([k, m]) =>
    [...new Set([m.min, 5, 10, 15, m.max])].filter((s) => s >= m.min && s <= m.max)
      .map((s) => [`${m.label} ${s}s`, P.videoCredits(k, s), m.perSec * s])),
  ["Prompt helper message", P.AGENT_CREDITS, P.COSTS.agentMessage],
];
let ok = true;
console.log(`Max AI cost per credit: $${P.MAX_COST_PER_CREDIT.toFixed(4)}\n`);
console.log("Tool".padEnd(28), "Credits".padStart(7), "Cost".padStart(8), ...P.PLANS.map((p) => p.name.padStart(9)));
for (const [name, credits, cost] of rows) {
  const margins = P.PLANS.map((p) => 1 - cost / (credits * P.netPerCredit(p)));
  if (margins.some((m) => m < P.TARGET_MARGIN)) ok = false;
  console.log(name.padEnd(28), String(credits).padStart(7), `$${cost.toFixed(3)}`.padStart(8),
    ...margins.map((m) => `${(m * 100).toFixed(1)}%`.padStart(9)));
}
for (const p of P.PLANS) {
  const per = Object.entries(P.VIDEO_MODELS).map(([k, m]) => `${(p.credits / P.videoCredits(k, 10)).toFixed(1)} × ${m.label}`).join(", ");
  console.log(`${p.name} ($${p.monthly}, ${p.credits} credits): 10 s videos = ${per}`);
}
// Credit packs must earn at least as much per credit as the plans (the credit prices assume the worst plan).
const floor = Math.min(...P.PLANS.map(P.netPerCredit));
for (const k of P.CREDIT_PACKS) {
  const net = (k.price * (1 - P.STRIPE_PCT) - P.STRIPE_FIXED) / k.credits;
  const ppc = ((k.price / k.credits) * 100).toFixed(2);
  console.log(`Pack ${k.credits} credits for $${k.price}: ${ppc}¢ a credit, worst-case margin ${((1 - P.MAX_COST_PER_CREDIT / net) * 100).toFixed(1)}%`);
  if (net < floor) ok = false;
}
if (!ok) { console.error("\nFAIL: a price is under the target margin."); process.exit(1); }
console.log("OK: every tool is at or above the target margin on every plan.");
