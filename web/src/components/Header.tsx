"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Coin, IconMenu, IconUser, IconX } from "./Icons";
import { useInApp, useStudioLocked } from "./AppShell";
import { Logo } from "./Logo";
import { useMe } from "./MeProvider";

export const NAV = [
  { href: "/character", label: "Characters" },
  { href: "/prompt", label: "Prompt Assistant" },
  { href: "/image", label: "Create image" },
  { href: "/video", label: "Video generator" },
  { href: "/plans", label: "Pricing" },
];

export function CreditsPill() {
  const { me, openPlans } = useMe();
  const router = useRouter();
  if (!me) return <div className="h-11 w-24 animate-pulse rounded-full bg-panel" />;
  const credits = me.signedIn ? me.credits : 0;
  const onClick = () => {
    if (me.signedIn && me.active) router.push("/billing");
    else openPlans();
  };
  return (
    <button
      onClick={onClick}
      className="pill flex h-10 shrink-0 items-center gap-1.5 rounded-full pl-1 pr-3 font-display text-base font-extrabold transition hover:border-brand/60 min-[400px]:h-11 min-[400px]:gap-2 min-[400px]:pl-1.5 min-[400px]:pr-4 min-[400px]:text-lg"
      title={me.signedIn ? "Your credits" : "Credits"}
    >
      <Coin className="h-7 w-7 min-[400px]:h-8 min-[400px]:w-8" />
      {credits.toLocaleString("en-US")}
    </button>
  );
}

export function AccountButton() {
  const { me } = useMe();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  if (!me || !me.signedIn) {
    return (
      <Link href="/login" aria-label="Sign in" className="grid h-11 w-11 place-items-center rounded-full bg-white/[.06] transition hover:bg-white/10">
        <IconUser className="h-6 w-6" />
      </Link>
    );
  }
  const initial = (me.email?.[0] ?? "Z").toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Account"
        className="btn-grad grid h-11 w-11 place-items-center rounded-full font-display text-lg"
      >
        {initial}
      </button>
      {open && (
        <div className="absolute right-0 top-14 z-50 w-64 overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
          <div className="border-b border-line px-4 py-3 text-sm">
            <div className="truncate text-muted">{me.email ?? "Local dev account"}</div>
            <div className="mt-1 font-semibold">{me.planName ? `${me.planName} plan` : "No plan yet"}{me.owner && " · owner"}</div>
          </div>
          <Link href="/creations" className="block px-4 py-3 text-sm hover:bg-white/5">My creations</Link>
          <Link href="/billing" className="block px-4 py-3 text-sm hover:bg-white/5">Plan & credits</Link>
          {me.localDev ? (
            <div className="px-4 py-3 text-xs text-amber">Local dev mode (no sign-in configured)</div>
          ) : (
            <form action="/auth/signout" method="post">
              <button className="w-full px-4 py-3 text-left text-sm text-muted hover:bg-white/5 hover:text-foreground">Sign out</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export function Header() {
  const [menu, setMenu] = useState(false);
  const inApp = useInApp();
  const pathname = usePathname();
  const locked = useStudioLocked();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close the menu after navigating
    setMenu(false);
  }, [pathname]);
  if (locked) return null;
  return (
    <header className={`sticky top-0 z-40 ${inApp ? "lg:hidden" : ""} border-b border-white/5 bg-[#0e0e13]/85 backdrop-blur-md`}>
      <nav className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-3 px-4 md:px-8">
        <Logo />
        <div className="hidden items-center gap-7 text-[15px] text-foreground/85 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`transition hover:text-white ${pathname === n.href ? "text-white" : ""}`}>
              {n.label}
            </Link>
          ))}
        </div>
        <div className="flex min-w-0 items-center gap-1.5 min-[400px]:gap-2.5">
          <CreditsPill />
          <AccountButton />
          <button onClick={() => setMenu((m) => !m)} aria-label="Menu" className="grid h-11 w-9 place-items-center lg:hidden">
            {menu ? <IconX className="h-7 w-7" /> : <IconMenu className="h-7 w-7" />}
          </button>
        </div>
      </nav>
      {menu && (
        <div className="max-h-[calc(100dvh-72px-88px-env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain border-t border-white/5 bg-[#0e0e13] px-4 pb-6 pt-2 lg:hidden">
          {[{ href: "/home", label: "Home" }, ...NAV, { href: "/explore", label: "Story ideas" }, { href: "/tutorial", label: "Tutorial" }, { href: "/creations", label: "My videos" }, { href: "/billing", label: "Plan & credits" }].map((n) => (
            <Link key={n.href} href={n.href} className="block border-b border-white/5 py-3.5 font-display text-lg font-bold">
              {n.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
