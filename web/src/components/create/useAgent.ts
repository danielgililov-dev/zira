"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { ApiError, post } from "@/lib/client";
import type { AgentReply, AgentTurn } from "@/lib/ai/agent";
import type { Brief } from "@/lib/brief";
import { useMe } from "../MeProvider";

export function useAgent() {
  const { me, refresh, openPlans } = useMe();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = useCallback(
    async (message: string, mode: "agent" | "image" | "video", history: AgentTurn[] = [], brief?: Brief): Promise<AgentReply | null> => {
      setError(null);
      if (me && !me.signedIn) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return null;
      }
      setBusy(true);
      try {
        const r = await post<AgentReply>("/api/agent", { message, mode, history, brief });
        refresh();
        return r;
      } catch (e) {
        const err = e as ApiError;
        if (err.code === "plan") openPlans("The prompt helper is included with a plan.");
        else if (err.code === "credits") openPlans("You're out of credits. Upgrade to get more.");
        else setError(err.message);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [me, router, refresh, openPlans],
  );
  return { ask, busy, error };
}
