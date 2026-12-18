"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api, post, type Generation } from "@/lib/client";
import { useMe } from "../MeProvider";

/** Starts a generation, handles "needs a plan / more credits / sign-in", then polls until it finishes. */
export function useGenerate() {
  const { me, refresh, openPlans } = useMe();
  const router = useRouter();
  const [gen, setGen] = useState<Generation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Polls one job every 2.5 s until it finishes. Kept in a ref so the timer can call the latest version.
  const pollRef = useRef<(id: string) => void>(() => {});
  useEffect(() => {
    pollRef.current = (id: string) => {
      timer.current = setTimeout(async () => {
        try {
          const g = await api<Generation>(`/api/generations/${id}`);
          setGen(g);
          if (g.status === "running" || g.status === "queued") pollRef.current(id);
          else {
            setBusy(false);
            if (g.status === "failed") {
              setError(g.error ?? "That didn't work.");
              refresh();
            }
          }
        } catch {
          pollRef.current(id);
        }
      }, 2500);
    };
  }, [refresh]);

  const run = useCallback(
    async (body: { tool: string; prompt: string; name?: string; params: Record<string, unknown> }) => {
      setError(null);
      if (me && !me.signedIn) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      setBusy(true);
      setGen(null);
      try {
        const g = await post<Generation>("/api/generate", body);
        setGen(g);
        refresh();
        if (g.status === "running" || g.status === "queued") pollRef.current(g.id);
        else {
          setBusy(false);
          if (g.status === "failed") setError(g.error);
        }
      } catch (e) {
        setBusy(false);
        const err = e as ApiError;
        if (err.code === "plan") openPlans();
        else if (err.code === "credits") openPlans(`${err.message} Upgrade your plan to get more credits.`);
        else if (err.code === "signin") router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        else setError(err.message);
      }
    },
    [me, router, refresh, openPlans],
  );

  const reset = useCallback(() => {
    setGen(null);
    setError(null);
  }, []);

  return { gen, busy, error, run, reset };
}
