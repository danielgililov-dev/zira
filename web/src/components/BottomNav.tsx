"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStudioLocked } from "./AppShell";
import { IconCompass, IconFilm, IconHome, IconImage, IconUser } from "./Icons";

const ITEMS = [
  { href: "/home", label: "Home", Icon: IconHome },
  { href: "/character", label: "Characters", Icon: IconUser },
  { href: "/video", label: "Video", Icon: IconFilm, center: true },
  { href: "/image", label: "Image", Icon: IconImage },
  { href: "/explore", label: "Ideas", Icon: IconCompass },
];

/** Phone-only tab bar, like an app. */
export function BottomNav() {
  const pathname = usePathname();
  if (useStudioLocked()) return null;
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0e0e13]/95 backdrop-blur-md lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pt-2">
        {ITEMS.map(({ href, label, Icon, center }) => {
          const active = pathname === href || (href === "/home" && pathname === "/create");
          return (
            <Link key={href} href={href} className="flex flex-col items-center gap-1 pb-2 text-[12px] font-semibold">
              {center ? (
                <span className="btn-grad -mt-1 grid h-12 w-16 place-items-center rounded-2xl">
                  <Icon className="h-6 w-6" />
                </span>
              ) : (
                <Icon className={`h-6 w-6 ${active ? "text-brand" : "text-muted"}`} />
              )}
              <span className={active || center ? "text-foreground" : "text-muted"}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
