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
  ["Image", P.IMAGE_CREDITS, P.COSTS.image],
  ...P.VIDEO_SECONDS.flatMap((s) =>
    Object.entries(P.VIDEO_QUALITIES).map(([q, v]) => [`Video ${q} ${s}s`, P.videoCredits(q, s), v.perSec * s])),
  ...P.TALK_SECONDS.map((s) => [`Talking ${s}s`, P.talkingCredits(s), (P.COSTS.talkingPerSec + P.COSTS.ttsPerSec) * s]),
  ...[15, 30, 60, 65, 90].map((s) => [`Full video ${s}s`, P.storyCredits(s), P.storyCost(s)]),
  ["Prompt helper message", P.AGENT_CREDITS, P.COSTS.agentMessage],
];
let ok = true;
console.log(`Max AI cost per credit: $${P.MAX_COST_PER_CREDIT.toFixed(4)}\n`);
console.log("Tool".padEnd(24), "Credits".padStart(7), "Cost".padStart(8), ...P.PLANS.map((p) => p.name.padStart(9)));
for (const [name, credits, cost] of rows) {
  const margins = P.PLANS.map((p) => 1 - cost / (credits * P.netPerCredit(p)));
  if (margins.some((m) => m < P.TARGET_MARGIN)) ok = false;
  console.log(name.padEnd(24), String(credits).padStart(7), `$${cost.toFixed(3)}`.padStart(8),
    ...margins.map((m) => `${(m * 100).toFixed(1)}%`.padStart(9)));
}
console.log(`\nCharacter + 5s standard video = ${P.PROJECT_CREDITS} credits → Plus covers ${Math.floor(1200 / P.PROJECT_CREDITS)} of them.`);
if (!ok) { console.error("\nFAIL: a price is under the target margin."); process.exit(1); }
console.log("OK: every tool is at or above the target margin on every plan.");
