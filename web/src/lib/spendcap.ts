import "server-only";
import { alert } from "./alert";
import { getStore } from "./store";

/**
 * A hard ceiling on what Zira can send to the AI providers per day (UTC), whoever is creating. Users can never spend
 * more than their credits, and credits are priced with a 70% margin; this cap is the extra safety net against bugs,
 * abuse or a surprise bill. Set ZIRA_DAILY_SPEND_CAP_USD in Vercel (default $25).
 */
export function dailyCap() {
  const n = Number(process.env.ZIRA_DAILY_SPEND_CAP_USD);
  return Number.isFinite(n) && n > 0 ? n : 25;
}

/** Before anything is charged: false if this creation would push today's provider spend over the cap. */
export async function underDailyCap(costUsd: number): Promise<boolean> {
  const since = new Date().toISOString().slice(0, 10) + "T00:00:00.000Z";
  const spent = await getStore().providerSpendSince(since);
  const cap = dailyCap();
  if (spent + costUsd > cap) {
    await alert("spend-cap", `Daily AI spending cap reached ($${spent.toFixed(2)} of $${cap}). New creations are paused until midnight UTC.`);
    return false;
  }
  if (spent + costUsd > cap * 0.8) {
    await alert("spend-80", `AI spending today is at $${(spent + costUsd).toFixed(2)} of the $${cap} daily cap.`);
  }
  return true;
}

export const BUSY_MESSAGE = "Zira is at capacity for today. Please try again in a few hours. You weren't charged.";
