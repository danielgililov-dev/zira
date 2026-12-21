"use client";

import Link from "next/link";
import { useInApp } from "./AppShell";
import { Logo } from "./Logo";

const COLS: { title: string; links: [string, string][] }[] = [
  { title: "Create", links: [["Video Generator", "/video"], ["Characters", "/character"], ["Create image", "/image"], ["Make yourself a cartoon", "/character?from=photo"]] },
  { title: "Learn", links: [["Tutorial", "/tutorial"], ["Explore", "/explore"], ["Pricing", "/plans"], ["FAQ", "/#faq"]] },
  { title: "Account", links: [["Sign in", "/login"], ["My creations", "/creations"], ["Plan & credits", "/billing"], ["Contact", "/contact"]] },
  { title: "Legal", links: [["Privacy Policy", "/privacy"], ["Terms of Service", "/terms"], ["Refund Policy", "/refund"]] },
];

export function Footer() {
  const inApp = useInApp();
  if (inApp) return null;
  return (
    <footer className="border-t border-white/10 bg-[#0e0e13] pb-24 lg:pb-0">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <Logo />
          <p className="mt-4 leading-relaxed text-foreground/60">
            AI cartoon videos starring your own characters, or you. They stay the same in every scene, with voices,
            lip-sync and sound.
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
          © Zira. Make yourself, people who said yes, or original characters: no celebrities, no one else&apos;s characters.
        </p>
      </div>
    </footer>
  );
}
