"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, type MeResponse } from "@/lib/client";

interface Ctx {
  me: MeResponse | null;
  refresh: () => Promise<void>;
  plansOpen: boolean;
  openPlans: (reason?: string) => void;
  closePlans: () => void;
  plansReason: string | null;
}

const MeContext = createContext<Ctx | null>(null);

export function MeProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [plansOpen, setPlansOpen] = useState(false);
  const [plansReason, setPlansReason] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    try {
      setMe(await api<MeResponse>("/api/me"));
    } catch {
      setMe({ signedIn: false, billing: false, aiLive: false });
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load the account once on mount
    refresh();
  }, [refresh]);
  const openPlans = useCallback((reason?: string) => {
    setPlansReason(reason ?? null);
    setPlansOpen(true);
  }, []);
  const closePlans = useCallback(() => setPlansOpen(false), []);
  return (
    <MeContext.Provider value={{ me, refresh, plansOpen, openPlans, closePlans, plansReason }}>{children}</MeContext.Provider>
  );
}

export function useMe() {
  const c = useContext(MeContext);
  if (!c) throw new Error("useMe outside MeProvider");
  return c;
}
