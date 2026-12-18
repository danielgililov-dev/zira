import {
  AGENT_CREDITS, CHARACTER_CREDITS, IMAGE_CREDITS, PLANS, TALK_SECONDS, VIDEO_SECONDS, VIDEO_QUALITIES, talkingCredits, videoCredits, storyCredits,
  type VideoQuality,
} from "@/lib/plans";
import { Coin } from "./Icons";

/** "Compare plans" + what each tool costs, so prices are never a surprise. */
export function PlanTable() {
  const rows: [string, number][] = [
    ["Character (every angle)", CHARACTER_CREDITS],
    ["Image", IMAGE_CREDITS],
    ...VIDEO_SECONDS.flatMap((s) =>
      (Object.keys(VIDEO_QUALITIES) as VideoQuality[]).map((q) => [`${VIDEO_QUALITIES[q].label} video · ${s}s`, videoCredits(q, s)] as [string, number]),
    ),
    ...TALK_SECONDS.map((s) => [`Talking video · up to ${s}s`, talkingCredits(s)] as [string, number]),
    ...[30, 60, 90].map((s) => [`Full video with voice & captions · ${s}s`, storyCredits(s)] as [string, number]),
    ["Prompt helper message", AGENT_CREDITS],
  ];
  return (
    <section id="compare" className="mx-auto mt-20 max-w-4xl">
      <h2 className="font-display text-3xl font-extrabold">Compare plans</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => (
          <div key={p.key} className={`rounded-3xl border p-6 ${p.recommended ? "border-brand glow bg-panel" : "border-line bg-panel"}`}>
            <div className="font-display text-2xl font-extrabold">{p.name}</div>
            <div className="mt-2">
              <span className="font-display text-4xl font-extrabold">${p.monthly}</span>
              <span className="text-muted">/month</span>
            </div>
            <div className="mt-3 flex items-center gap-2 font-semibold"><Coin /> {p.credits.toLocaleString("en-US")} credits / month</div>
            <p className="mt-2 text-sm text-muted">{p.blurb}</p>
          </div>
        ))}
      </div>
      <h3 className="mt-12 font-display text-2xl font-extrabold">What things cost</h3>
      <div className="mt-4 overflow-hidden rounded-3xl border border-line">
        {rows.map(([label, credits], i) => (
          <div key={label} className={`flex items-center justify-between px-5 py-3.5 ${i % 2 ? "bg-panel" : "bg-[#141419]"}`}>
            <span>{label}</span>
            <span className="flex items-center gap-1.5 font-semibold"><Coin className="h-4 w-4" />{credits}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">
        Monthly credits refresh each billing month and don&apos;t roll over. Credits from failed generations are always refunded.
      </p>
    </section>
  );
}
