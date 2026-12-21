import Image from "next/image";

/** Example scenes made with Zira, shown drifting beside the home headline. */
const SCENES = [
  { src: "/home/wall/pizza-dragon.webp", alt: "Cartoon: a dragon pops out of a pizza box" },
  { src: "/home/wall/grandma-review.webp", alt: "Cartoon: grandma tastes a weird energy drink" },
  { src: "/home/wall/winning-goal.webp", alt: "Cartoon: a last-second winning goal" },
  { src: "/home/wall/space-cat.webp", alt: "Cartoon: a cat astronaut chases a snack" },
  { src: "/home/wall/birthday-chaos.webp", alt: "Cartoon: a birthday cake explodes" },
  { src: "/home/wall/neon-ride.webp", alt: "Cartoon: a girl and her dog ride through a neon city" },
];

function Card({ src, alt, w }: { src: string; alt: string; w: number }) {
  return (
    <div className="shrink-0 p-2" style={{ width: w + 16 }}>
      <div className="overflow-hidden rounded-[22px] border border-white/10 shadow-[0_20px_50px_-20px_rgba(0,0,0,.8)]">
        <Image src={src} alt={alt} width={460} height={824} sizes={`${w}px`} className="aspect-[9/16] w-full object-cover" priority />
      </div>
    </div>
  );
}

/** One endless column; the list is drawn twice so the -50% loop is seamless. */
function Column({ items, dir, className }: { items: typeof SCENES; dir: "up" | "down"; className: string }) {
  return (
    <div className={`pointer-events-none absolute top-0 bottom-0 hidden overflow-hidden xl:block ${className}`} style={{ maskImage: "linear-gradient(transparent, #000 14%, #000 86%, transparent)" }} aria-hidden>
      <div className={dir === "up" ? "wall-up" : "wall-down"}>
        {[...items, ...items].map((s, i) => (
          <Card key={i} {...s} w={210} />
        ))}
      </div>
    </div>
  );
}

export function HeroWall() {
  return (
    <>
      <Column items={SCENES.slice(0, 3)} dir="up" className="left-[max(1rem,calc(50%-640px))] w-[226px] -rotate-3" />
      <Column items={SCENES.slice(3)} dir="down" className="right-[max(1rem,calc(50%-640px))] w-[226px] rotate-3" />
    </>
  );
}

/** Phones and tablets: the same scenes as a sliding strip. */
export function HeroStrip() {
  return (
    <div className="relative left-1/2 mt-10 w-screen -translate-x-1/2 overflow-hidden xl:hidden" style={{ maskImage: "linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent)" }}>
      <div className="wall-x flex w-max">
        {[...SCENES, ...SCENES].map((s, i) => (
          <Card key={i} {...s} w={150} />
        ))}
      </div>
    </div>
  );
}
