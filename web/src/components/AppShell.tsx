"use client";

import Link from "next/link";
import { createContext, useContext, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AccountButton, CreditsPill } from "./Header";
import { IconBolt, IconCompass, IconFilm, IconHome, IconImage, IconLayers, IconPlay, IconSparkle, IconUser } from "./Icons";
import { Logo } from "./Logo";
import { useMe } from "./MeProvider";
import { PlanPicker } from "./PlanPicker";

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

type IconT = (p: { className?: string }) => React.ReactNode;

function Item({ href, label, Icon }: { href: string; label: string; Icon: IconT }) {
  const path = usePathname();
  const active = path === href;
  return (
    <Link
      href={href}
      className={`relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-[14px] font-semibold transition ${
        active
          ? "bg-gradient-to-r from-brand/30 to-pink/15 text-white shadow-[inset_0_0_0_1px_rgba(139,140,248,.35),0_6px_24px_-10px_rgba(242,96,158,.6)]"
          : "text-foreground/70 hover:bg-white/5 hover:text-white"
      }`}
    >
      <Icon className={`h-[18px] w-[18px] ${active ? "text-white" : ""}`} />
      {label}
      {active && <span className="bg-grad absolute inset-x-3 -bottom-px h-[2px] rounded-full" />}
    </Link>
  );
}

function Sidebar() {
  const { me, openPlans } = useMe();
  const name = (me?.signedIn && me.email) || "Local dev account";
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col overflow-y-auto px-3 pb-4 pt-5 lg:flex">
      {/* Tinted panel, brightest at the top, like a lit studio wall */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(129,131,244,.30)_0%,rgba(160,100,220,.16)_35%,rgba(242,96,158,.08)_70%,rgba(12,12,16,0)_100%)]" />
      <div className="px-2">
        <Logo />
      </div>
      <nav className="mt-6 space-y-0.5">
        {MAIN.map((i) => <Item key={i.href} {...i} />)}
      </nav>
      <div className="mb-1.5 mt-5 px-3 text-[11px] font-bold uppercase tracking-[.18em] text-muted">Create</div>
      <nav className="space-y-0.5">
        {CREATE.map((i) => <Item key={i.href} {...i} />)}
      </nav>
      <div className="mt-auto space-y-2.5 pt-6">
        {me?.signedIn && !me.active && !me.owner && (
          <button onClick={() => openPlans()} className="btn-grad w-full rounded-xl px-3 py-2.5 font-display text-sm">Choose a plan</button>
        )}
        <div className="rounded-xl border border-white/10 bg-black/25 p-1 text-[13px] backdrop-blur">
          {([["/tutorial", "Tutorial", IconPlay], ["/billing", "Plan & credits", IconBolt], ["/contact", "Contact support", IconUser]] as [string, string, IconT][]).map(([href, label, I]) => (
            <Link key={href} href={href} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-foreground/70 hover:bg-white/5 hover:text-white">
              <I className="h-4 w-4" /> {label}
            </Link>
          ))}
        </div>
        {me?.signedIn && (
          <Link href="/billing" className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-white/5">
            <span className="bg-grad grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold text-ink">{name[0]?.toUpperCase()}</span>
            <span className="truncate text-[13px] text-foreground/75">{name}</span>
          </Link>
        )}
      </div>
    </aside>
  );
}

/** Pages a signed-in account without a plan may still read. */
const OPEN_WITHOUT_PLAN = ["/terms", "/privacy", "/refund", "/contact"];

/** True while a signed-in account may not see the studio: still loading, or no active plan. */
export function useStudioLocked() {
  const inApp = useInApp();
  const { me } = useMe();
  if (!inApp) return false;
  if (!me) return true;
  return me.signedIn && !me.active && !me.owner;
}

/**
 * Signed in but no active plan: no studio at all, only the plan picker (and sign out). Creating is also refused by the
 * server without a plan; this keeps the studio itself out of reach. Returning from Stripe, it waits for the plan to land.
 */
function PlanGate() {
  const { refresh } = useMe();
  const paying = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("checkout") === "success";
  useEffect(() => {
    if (!paying) return;
    const id = setInterval(() => void refresh(), 2500);
    return () => clearInterval(id);
  }, [paying, refresh]);
  return (
    <main className="relative flex min-h-screen flex-1 flex-col items-center px-4 pb-16 pt-8">
      <div className="pointer-events-none absolute left-1/2 top-[-200px] -z-10 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[#8183f4]/20 blur-[140px]" />
      <div className="flex w-full max-w-xl items-center justify-between">
        <Logo />
        <form action="/auth/signout" method="post">
          <button className="rounded-full border border-white/15 px-4 py-2 text-sm text-foreground/75 hover:bg-white/5 hover:text-white">Sign out</button>
        </form>
      </div>
      <div className="mt-10 w-full max-w-xl">
        {paying ? (
          <div className="rounded-3xl border border-line bg-panel p-8 text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-pink" />
            <h1 className="mt-5 font-display text-2xl font-extrabold">Setting up your plan…</h1>
            <p className="mt-2 text-muted">Payment received. Your studio opens in a few seconds.</p>
          </div>
        ) : (
          <>
            <h1 className="font-display text-4xl font-extrabold tracking-tight md:text-5xl">
              Choose a plan to <span className="text-gradient">start creating</span>
            </h1>
            <p className="mb-8 mt-2 text-lg text-muted">Your studio opens as soon as you subscribe. Cancel anytime.</p>
            <PlanPicker />
          </>
        )}
      </div>
    </main>
  );
}

/** Wraps every page. Studio pages get the sidebar and a framed content area on big screens. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const inApp = useInApp();
  const { openPlans, me } = useMe();
  const router = useRouter();
  const locked = useStudioLocked();
  const path = usePathname();
  if (!inApp) return <>{children}</>;
  // Signed in: wait for the account before showing anything, so a planless account never glimpses the studio.
  if (!me) return <div className="min-h-screen flex-1" />;
  if (locked) {
    if (!OPEN_WITHOUT_PLAN.some((p) => path.startsWith(p))) return <PlanGate />;
    // Legal and contact pages: readable, but without the studio around them.
    return (
      <div className="flex flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 pt-6">
          <Logo />
          <Link href="/home" className="rounded-full border border-white/15 px-4 py-2 text-sm text-foreground/75 hover:bg-white/5 hover:text-white">Choose a plan</Link>
        </div>
        {children}
      </div>
    );
  }
  return (
    <>
      <Sidebar />
      <div className="flex flex-1 flex-col lg:ml-60 lg:mr-3 lg:mt-3 lg:min-h-[calc(100vh-12px)] lg:rounded-t-[28px] lg:border lg:border-b-0 lg:border-white/10 lg:bg-[#111117]">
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
