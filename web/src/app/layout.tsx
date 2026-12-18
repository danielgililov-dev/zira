import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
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

export const metadata: Metadata = {
  title: "Zira — Create anything you can imagine",
  description:
    "Make original AI characters that look the same from every angle, then put them in images, videos and talking clips with natural voices.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#0c0c10", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <MeProvider>
          <Header />
          {children}
          <BottomNav />
          <PlanSheet />
        </MeProvider>
      </body>
    </html>
  );
}
