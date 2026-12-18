import "server-only";

/**
 * Owner alerts from the website (payment sync failures, clipping server unreachable). Uses the same
 * ZIRA_ALERT_WEBHOOK (Discord or Slack incoming webhook) as the clipping server. Rate-limited per kind of alert
 * within each server instance; never throws.
 */
const last = new Map<string, number>();
const QUIET_MS = 15 * 60 * 1000;

export async function alert(key: string, message: string): Promise<void> {
  console.error(`ALERT ${key}: ${message}`);
  const url = process.env.ZIRA_ALERT_WEBHOOK;
  const now = Date.now();
  if (!url || now - (last.get(key) ?? 0) < QUIET_MS) return;
  last.set(key, now);
  const text = `⚠️ Zira website: ${message}`.slice(0, 1900);
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text, text }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    console.error("alert webhook failed", e);
  }
}
