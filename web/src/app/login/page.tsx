import Link from "next/link";
import { Logo } from "@/components/Logo";
import { AUTH_ENABLED } from "@/lib/supabase/env";
import { GoogleButton } from "./GoogleButton";

export const metadata = { title: "Sign up — Zira" };

export default function LoginPage() {
  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-5 py-20">
      <div className="pointer-events-none absolute left-1/2 top-[-200px] h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-violet/25 blur-[120px]" />
      <div className="relative w-full max-w-sm rounded-3xl border border-line bg-panel p-8 text-center">
        <div className="flex justify-center"><Logo /></div>
        <h1 className="mt-6 font-display text-2xl font-black">Create your account</h1>
        <p className="mt-2 text-sm text-muted">Sign up to make cartoon videos, characters and images. Already have an account? The same button signs you in.</p>
        <div className="mt-8">
          {AUTH_ENABLED ? (
            <GoogleButton />
          ) : process.env.NODE_ENV === "production" && process.env.ZIRA_ALLOW_NO_AUTH !== "1" ? (
            <div className="rounded-xl border border-line bg-ink p-4 text-sm text-muted">Accounts are opening soon. Check back shortly.</div>
          ) : (
            <div className="rounded-xl border border-amber-300/30 bg-amber-300/10 p-4 text-left text-sm text-amber-200">
              Sign-in isn&apos;t configured yet (no Supabase keys), so the app runs as a single local user.
              <Link href="/home" className="mt-3 block font-semibold text-brand">Open the app →</Link>
            </div>
          )}
        </div>
        <p className="mt-6 text-xs text-muted">
          By continuing you agree to our <Link href="/terms" className="underline">Terms</Link> and{" "}
          <Link href="/privacy" className="underline">Privacy Policy</Link>, confirm you<Link href="/privacy" className="underline">Privacy Policy</Link>, and to only create original characters.apos;re 13 or older (with a parent&apos;s OK if under 18), and agree to only create original characters.
        </p>
      </div>
    </main>
  );
}
