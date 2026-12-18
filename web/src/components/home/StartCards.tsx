import Link from "next/link";
import { CHARACTER_CREDITS, IMAGE_CREDITS, storyCredits, talkingCredits, videoCredits } from "@/lib/plans";
import { Turnaround } from "../create/Turnaround";
import { IconArrow, IconFilm, IconImage, IconMic, IconUser } from "../Icons";

function Frames({ hues }: { hues: number[] }) {
  return (
    <div className="flex h-full items-center justify-center gap-3 px-4">
      {hues.map((h, i) => (
        <div
          key={i}
          className="h-[78%] w-1/4 rounded-2xl border border-white/10 shadow-xl"
          style={{
            background: `linear-gradient(160deg, hsl(${h} 70% 62%), hsl(${(h + 50) % 360} 70% 35%))`,
            transform: `translateY(${i % 2 ? 10 : -6}px) rotate(${(i - 1) * 3}deg)`,
          }}
        />
      ))}
    </div>
  );
}

const CARDS = [
  { href: "/character", title: "Character Creator", cta: "Create character", Icon: IconUser, credits: CHARACTER_CREDITS, art: (
      <div className="flex h-full justify-center gap-3 bg-[#0f0f14] px-6">
        <div className="h-full w-1/3 overflow-hidden"><Turnaround kind="boy" /></div>
        <div className="h-full w-1/3 overflow-hidden"><Turnaround kind="girl" /></div>
      </div>
    ) },
  { href: "/image", title: "Image Generator", cta: "Create image", Icon: IconImage, credits: IMAGE_CREDITS, art: <Frames hues={[220, 330, 30, 270]} /> },
  { href: "/video", title: "Video Generator", cta: "Create video", Icon: IconFilm, credits: videoCredits("standard", 5), art: <Frames hues={[250, 300, 15]} /> },
  { href: "/talking", title: "Talking Video", cta: "Make them talk", Icon: IconMic, credits: talkingCredits(10), art: <Frames hues={[190, 260, 340]} /> },
  { href: "/story", title: "Full Video", cta: "Make a full video", Icon: IconFilm, credits: storyCredits(30), art: <Frames hues={[280, 200, 20, 120, 320]} />, wide: true },
];

export function StartCards() {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {CARDS.map(({ href, title, cta, Icon, credits, art, ...rest }) => (
        <Link key={href} href={href} className={`card-tile group overflow-hidden rounded-3xl ${"wide" in rest ? "md:col-span-2" : ""}`}>
          <div className="mesh h-56 overflow-hidden md:h-64">{art}</div>
          <div className="border-t border-white/5 p-5">
            <div className="flex items-center gap-3 font-display text-2xl font-extrabold">
              <Icon className="h-6 w-6" />
              {title}
            </div>
            <div className="mt-2 flex items-center justify-between text-muted">
              <span>{cta} · from {credits} credits</span>
              <IconArrow className="h-6 w-6 text-pink transition group-hover:translate-x-1" />
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
