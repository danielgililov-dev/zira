"use client";

import Link from "next/link";
import { createContext, useContext } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AccountButton, CreditsPill } from "./Header";
import { IconCompass, IconFilm, IconHome, IconImage, IconLayers, IconSparkle, IconUser } from "./Icons";
import { Logo } from "./Logo";
import { useMe } from "./MeProvider";

/** The server's guess at page load: is there a sign-in cookie? Used until /api/me answers, so there's no flash. */
const SignedInHint = createContext(false);

export function SessionHint({ signedIn, children }: { signedIn: boolean; children: React.ReactNode }) {
  return <SignedInHint.Provider value={signedIn}>{children}</SignedInHint.Provider>;
}

/** Signed in: the studio (sidebar) on every page. Signed out: the public website (header and footer). */
export function useInApp() {
  const { me } = useMe();
  const hint = useContext(SignedInHint);
  return me ? me.signedIn : hint;
}

const MAIN = [
  { href: "/home", label: "Home", Icon: IconHome },
  { href: "/creations", label: "My videos", Icon: IconLayers },
  { href: "/character", label: "Characters", Icon: IconUser },
];
const CREATE = [
  { href: "/prompt", label: "Prompt Assistant", Icon: IconSparkle },
  { href: "/image", label: "Create image", Icon: IconImage },
  { href: "/video", label: "Video generator", Icon: IconFilm },
  { href: "/explore", label: "Story ideas", Icon: IconCompass },
];

function Item({ href, label, Icon }: { href: string; label: string; Icon: (p: { className?: string }) => React.ReactNode }) {
  const path = usePathname();
  const active = path === href;
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-[15px] font-semibold transition ${
        active ? "border-brand/50 bg-brand/15 text-white shadow-[0_8px_30px_-12px_rgba(139,140,248,.7)]" : "border-transparent text-foreground/75 hover:bg-white/5 hover:text-white"
      }`}
    >
      <Icon className={`h-5 w-5 ${active ? "text-brand" : ""}`} />
      {label}
    </Link>
  );
}

function Sidebar() {
  const { me, openPlans } = useMe();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col overflow-y-auto px-5 pb-5 pt-6 lg:flex">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(90%_45%_at_0%_0%,rgba(129,131,244,.28),transparent_70%),radial-gradient(70%_35%_at_100%_100%,rgba(242,96,158,.14),transparent_70%)]" />
      <div className="px-2">
        <Logo />
      </div>
      <nav className="mt-8 space-y-1">
        {MAIN.map((i) => <Item key={i.href} {...i} />)}
      </nav>
      <div className="mb-2 mt-7 px-4 text-xs font-bold uppercase tracking-[.18em] text-muted">Create</div>
      <nav className="space-y-1">
        {CREATE.map((i) => <Item key={i.href} {...i} />)}
      </nav>
      <div className="mt-auto space-y-3 pt-8">
        {me?.signedIn && !me.active && !me.owner && (
          <button onClick={() => openPlans()} className="btn-grad w-full rounded-2xl px-4 py-3 font-display">Choose a plan</button>
        )}
        <div className="rounded-2xl border border-line bg-panel/70 p-1.5 text-[15px]">
          <Link href="/tutorial" className="block rounded-xl px-3 py-2.5 text-foreground/75 hover:bg-white/5 hover:text-white">Tutorial</Link>
          <Link href="/billing" className="block rounded-xl px-3 py-2.5 text-foreground/75 hover:bg-white/5 hover:text-white">Plan &amp; credits</Link>
          <Link href="/contact" className="block rounded-xl px-3 py-2.5 text-foreground/75 hover:bg-white/5 hover:text-white">Contact support</Link>
        </div>
        {me?.signedIn && <div className="truncate px-3 text-sm text-muted">{me.email ?? "Local dev account"}</div>}
      </div>
    </aside>
  );
}

/** Wraps every page. Studio pages get the sidebar and a framed content area on big screens. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const inApp = useInApp();
  const { openPlans, me } = useMe();
  const router = useRouter();
  if (!inApp) return <>{children}</>;
  return (
    <>
      <Sidebar />
      <div className="flex flex-1 flex-col lg:ml-72 lg:mr-3 lg:mt-3 lg:min-h-[calc(100vh-12px)] lg:rounded-t-[28px] lg:border lg:border-b-0 lg:border-white/10 lg:bg-[#111117]">
        <div className="hidden items-center justify-end gap-3 px-8 pt-6 lg:flex">
          <CreditsPill />
          <button onClick={() => (me?.signedIn && me.active ? router.push("/billing") : openPlans())} className="flex h-11 items-center gap-2 rounded-full bg-white px-5 font-display font-bold text-ink transition hover:bg-white/90">
            <IconSparkle className="h-4 w-4" /> {me?.signedIn && me.active ? "Upgrade" : "Get credits"}
          </button>
          <AccountButton />
        </div>
        {children}
      </div>
    </>
  );
}
