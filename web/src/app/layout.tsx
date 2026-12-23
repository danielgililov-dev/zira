import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import { AppShell, SessionHint } from "@/components/AppShell";
import { AUTH_ENABLED } from "@/lib/supabase/env";
import { BottomNav } from "@/components/BottomNav";
import { Header } from "@/components/Header";
import { MeProvider } from "@/components/MeProvider";
import { PlanSheet } from "@/components/PlanPicker";
import "./globals.css";

const jakarta = localFont({
  src: [
    { path: "../fonts/PlusJakartaSans_700Bold.ttf", weight: "700", style: "normal" },
    { path: "../fonts/PlusJakartaSans_800ExtraBold.ttf", weight: "800", style: "normal" },
    { path: "../fonts/PlusJakartaSans_800ExtraBold.ttf", weight: "900", style: "normal" },
  ],
  variable: "--font-jakarta",
  display: "swap",
});

/** Rounded, playful face for the wordmark and the home headline only. */
const fredoka = localFont({
  src: "../fonts/Fredoka-Variable.ttf",
  weight: "300 700",
  variable: "--font-fredoka",
  display: "swap",
});

const inter = localFont({
  src: [
    { path: "../fonts/Inter_400Regular.ttf", weight: "400", style: "normal" },
    { path: "../fonts/Inter_500Medium.ttf", weight: "500", style: "normal" },
    { path: "../fonts/Inter_600SemiBold.ttf", weight: "600", style: "normal" },
    { path: "../fonts/Inter_700Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://zira-web-two.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Zira — AI cartoon videos with your characters",
  description:
    "Turn yourself or an original character into a cartoon, then make animated videos with voices, lip-sync and sound.",
  icons: { icon: [{ url: "/favicon-64.png", type: "image/png" }], apple: "/apple-icon.png" },
  openGraph: {
    type: "website",
    siteName: "Zira",
    title: "Zira — Your idea. Now a cartoon.",
    description: "AI cartoon videos starring you or your own characters, with voices and sound.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Zira — Your idea. Now a cartoon.",
    description: "AI cartoon videos starring you or your own characters, with voices and sound.",
  },
};

export const viewport: Viewport = { themeColor: "#0c0c10", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Supabase keeps the session in "sb-<project>-auth-token" cookies. Without sign-in configured, everyone is the dev user.
  const jar = await cookies();
  const signedIn = !AUTH_ENABLED || jar.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
  return (
    <html lang="en" className={`${jakarta.variable} ${inter.variable} ${fredoka.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {/* Shared gradients for the logo and credit coin. Kept outside any hidden element so they always render. */}
        <svg width="0" height="0" className="absolute" aria-hidden>
          <defs>
            <linearGradient id="zira-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8183f4" />
              <stop offset=".5" stopColor="#f2609e" />
              <stop offset="1" stopColor="#fdb43c" />
            </linearGradient>
            <linearGradient id="zira-ribbon" x1="8" y1="10" x2="40" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#8183f4" />
              <stop offset=".4" stopColor="#c06ee0" />
              <stop offset=".68" stopColor="#f2609e" />
              <stop offset="1" stopColor="#fdb43c" />
            </linearGradient>
            <linearGradient id="coin-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8183f4" />
              <stop offset=".55" stopColor="#f2609e" />
              <stop offset="1" stopColor="#fdb43c" />
            </linearGradient>
          </defs>
        </svg>
        <MeProvider>
          <SessionHint signedIn={signedIn}>
          <Header />
          <AppShell>{children}</AppShell>
          <BottomNav />
          <PlanSheet />
          </SessionHint>
        </MeProvider>
      </body>
    </html>
  );
}
