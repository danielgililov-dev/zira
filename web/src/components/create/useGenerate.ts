"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api, post, type Generation } from "@/lib/client";
import { useMe } from "../MeProvider";

/** Starts a generation, handles "needs a plan / more credits / sign-in", then polls until it finishes. */
/** On phones the result card sits below the form: bring it into view once a job starts. */
function showResult() {
  if (typeof window === "undefined" || window.innerWidth >= 1024) return;
  setTimeout(() => document.querySelector("[data-results]")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
}

/**
 * Pass the tool to pick up where it left off: after a reload (or coming back to the page) the newest unfinished job of
 * that tool is shown and checked on again until it's done.
 */
export function useGenerate(resume?: "character" | "image" | "video") {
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

  const signedIn = Boolean(me?.signedIn);
  useEffect(() => {
    if (!resume || !signedIn) return;
    let cancelled = false;
    api<Generation[]>(`/api/generations?tool=${resume}`)
      .then((list) => {
        const open = list.find(
          (g) => (g.status === "running" || g.status === "queued") && Date.now() - new Date(g.created_at).getTime() < 6 * 3600_000,
        );
        if (cancelled || !open) return;
        setGen((cur) => cur ?? open);
        setBusy(true);
        pollRef.current(open.id);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [resume, signedIn]);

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
        showResult();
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
