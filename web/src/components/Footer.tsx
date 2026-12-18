import Link from "next/link";
import { Logo } from "./Logo";

const COLS: { title: string; links: [string, string][] }[] = [
  { title: "Create", links: [["Character Creator", "/character"], ["Image Generator", "/image"], ["Image to Video", "/video"], ["Talking Video", "/talking"], ["Full Video", "/story"]] },
  { title: "Learn", links: [["Tutorial", "/tutorial"], ["Explore", "/explore"], ["Pricing", "/plans"], ["FAQ", "/#faq"]] },
  { title: "Account", links: [["Sign in", "/login"], ["My creations", "/creations"], ["Plan & credits", "/billing"], ["Contact", "/contact"]] },
  { title: "Legal", links: [["Privacy Policy", "/privacy"], ["Terms of Service", "/terms"], ["Refund Policy", "/refund"]] },
];

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#0e0e13] pb-24 lg:pb-0">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <Logo />
          <p className="mt-4 leading-relaxed text-foreground/60">
            Original AI characters that stay the same in every image and video. Make them talk, move and star in your
            stories.
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="font-display text-lg font-extrabold">{c.title}</div>
            <ul className="mt-4 space-y-3 text-foreground/60">
              {c.links.map(([label, href]) => (
                <li key={label}>
                  <Link href={href} className="transition hover:text-white">{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-5 py-6 text-sm text-foreground/50">
          © Zira. Create original characters only: no real people, no one else&apos;s characters.
        </p>
      </div>
    </footer>
  );
}
