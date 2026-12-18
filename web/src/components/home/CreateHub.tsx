"use client";

import Link from "next/link";
import { IconArrow, IconSparkle } from "../Icons";
import { useMe } from "../MeProvider";

/** Nudges new accounts into the 3-step guide until they finish or skip it. */
export function FirstRunBanner() {
  const { me } = useMe();
  if (!me?.signedIn || me.onboarded) return null;
  return (
    <Link href="/start" className="grad-border mb-7 flex items-center justify-between gap-4 rounded-3xl p-5" style={{ ["--card-bg" as string]: "#17171d" }}>
      <span className="flex items-center gap-3">
        <IconSparkle className="h-7 w-7 text-pink" />
        <span>
          <span className="block font-display text-xl font-extrabold">New here? Make your first video in 3 steps</span>
          <span className="text-muted">Character → Video → Save</span>
        </span>
      </span>
      <IconArrow className="h-6 w-6 shrink-0" />
    </Link>
  );
}
