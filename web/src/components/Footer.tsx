"use client";

import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/site";
import { useInApp } from "./AppShell";

const COLS: { title: string; links: [string, string][] }[] = [
  {
    title: "Product",
    links: [
      ["Characters", "/character"], ["Prompt Assistant", "/prompt"], ["Create image", "/image"], ["Video generator", "/video"],
      ["Story ideas", "/explore"], ["Pricing", "/plans"], ["Tutorial", "/tutorial"],
    ],
  },
  {
    title: "Models",
    links: [["Seedance 2.5", "/video"], ["Seedance 2.5 Flash", "/video"], ["Kling O3", "/video"], ["Nano Banana", "/image"], ["Seedream", "/image"], ["Claude", "/prompt"]],
  },
  {
    title: "Help & legal",
    links: [["Sign in", "/login"], ["Contact", "/contact"], ["FAQ", "/#faq"], ["Terms", "/terms"], ["Privacy", "/privacy"], ["Refunds", "/refund"]],
  },
];

export function Footer() {
  const inApp = useInApp();
  if (inApp) return null;
  return (
    <footer className="relative overflow-hidden pb-24 lg:pb-0">
      <div className="mx-auto max-w-6xl px-5 pb-8 pt-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_auto]">
          <div>
            <p className="font-fun text-4xl font-bold uppercase leading-[.95] md:text-5xl">
              AI studio for
              <br />
              cartoon videos
              <br />
              <span className="text-gradient">that get watched.</span>
            </p>
            <p className="mt-4 text-foreground/60">Type an idea, cast your characters, post the video.</p>
            <div className="mt-10 grid grid-cols-2 gap-8 sm:grid-cols-3">
              {COLS.map((c) => (
                <div key={c.title}>
                  <div className="kicker">{c.title}</div>
                  <ul className="mt-4 space-y-2.5 text-foreground/60">
                    {c.links.map(([label, href]) => (
                      <li key={label}>
                        <Link href={href} className="transition hover:text-white">{label}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
          {/* Big glowing wordmark, like the home page's */}
          <div className="relative flex items-end justify-start self-end lg:justify-end" aria-hidden>
            <div className="pointer-events-none absolute bottom-0 left-1/2 h-40 w-[420px] -translate-x-1/2 rounded-full bg-[#f2609e]/25 blur-[90px]" />
            <span className="relative flex items-end font-fun text-[7rem] font-bold leading-[.8] md:text-[9rem]">
              {/* eslint-disable-next-line @next/next/no-img-element -- static brand art */}
              <img src="/brand/z-3d.webp" alt="" className="z-float -mr-[.1em] h-[1.25em] w-[1.25em] self-center mix-blend-screen" />
              <span className="wordmark-glow pb-[.12em]">ir<span className="text-gradient">a</span></span>
            </span>
          </div>
        </div>
        <div className="mt-14 flex flex-col gap-2 border-t border-white/10 pt-6 text-sm text-foreground/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Zira. Make yourself, people who said yes, or original characters: no celebrities.</p>
          {SUPPORT_EMAIL && <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-white">{SUPPORT_EMAIL}</a>}
        </div>
      </div>
    </footer>
  );
}
