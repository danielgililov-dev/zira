import { NextResponse, type NextRequest } from "next/server";
import { checkAccess, loadProfile } from "@/lib/account";
import { refund } from "@/lib/generate";
import { agentLive, askAgent, readBrief, type AgentMode, type AgentTurn } from "@/lib/ai/agent";
import { AGENT_CREDITS, COSTS } from "@/lib/plans";
import { BUSY_MESSAGE, underDailyCap } from "@/lib/spendcap";
import { checkPrompt } from "@/lib/safety";
import { isOwner, getSessionUser } from "@/lib/session";
import { getStore } from "@/lib/store";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ detail: "Please sign in.", code: "signin" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { message?: string; history?: AgentTurn[]; mode?: AgentMode; brief?: unknown };
  const message = String(body.message ?? "").trim().slice(0, 1500);
  if (!message) return NextResponse.json({ detail: "Type an idea first." }, { status: 400 });
  const blocked = checkPrompt(message);
  if (blocked) return NextResponse.json({ detail: blocked, code: "blocked" }, { status: 400 });
  const brief = readBrief(body.brief);
  const mode: AgentMode = brief ? (brief.kind === "ideas" ? "agent" : brief.kind) : body.mode === "image" || body.mode === "video" ? body.mode : "agent";
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.content === "string")
    .slice(-6);

  const store = getStore();
  const profile = await loadProfile(user);
  const problem = checkAccess(user, profile, AGENT_CREDITS);
  if (problem) {
    return NextResponse.json(
      { detail: problem === "plan" ? "The prompt helper is included with a plan." : "You're out of credits.", code: problem },
      { status: 402 },
    );
  }
  const charge = isOwner(user) ? 0 : AGENT_CREDITS;
  const live = agentLive();
  if (live && !(await underDailyCap(COSTS.agentMessage))) return NextResponse.json({ detail: BUSY_MESSAGE, code: "busy" }, { status: 503 });
  const gen = await store.createGeneration({
    user_id: user.id, tool: "agent", prompt: message, credits: charge, provider: live ? "agent" : "mock",
    params: { mode, ...(brief ? { brief } : {}), ...(live ? { cost_usd: COSTS.agentMessage } : {}) },
  });
  if (charge) {
    const spent = await store.spend(user.id, charge, "generation:agent", `gen:${gen.id}`);
    if (spent.balance < 0) {
      await store.deleteGeneration(user.id, gen.id);
      return NextResponse.json({ detail: "You're out of credits.", code: "credits" }, { status: 402 });
    }
    gen.provider_state = { fromMonthly: spent.fromMonthly };
  }
  try {
    const reply = await askAgent(message, history, mode, brief);
    await store.updateGeneration(gen.id, { status: "succeeded", output: { kind: "text", url: "", text: reply.prompt ?? (reply.ideas?.join("\n\n") || reply.reply) } });
    return NextResponse.json(reply);
  } catch (e) {
    console.error("agent", e);
    await refund(user.id, gen);
    await store.updateGeneration(gen.id, { status: "failed", error: String(e).slice(0, 300), refunded: Boolean(charge) });
    return NextResponse.json({ detail: "The helper is busy. Your credits were refunded; try again." }, { status: 502 });
  }
}
