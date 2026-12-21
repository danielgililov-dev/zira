import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { paidAiAllowed } from "./index";

/**
 * The prompt helper ("Agent"): turns a rough idea into a ready-to-use prompt for the image or video tools.
 * PAID only when ZIRA_AI_LIVE=1 and ANTHROPIC_API_KEY is set; otherwise a free rule-based helper answers.
 */

export type AgentMode = "agent" | "video" | "image";
export interface AgentTurn {
  role: "user" | "assistant";
  content: string;
}
export interface AgentReply {
  reply: string;
  prompt: string | null; // a ready-to-use prompt the UI can send to a tool
  target: "image" | "video" | null;
}

const SYSTEM = `You are Zira's prompt helper. Zira makes 3D cartoon characters, cartoon images and short animated cartoon videos
with voices, lip-sync and sound. Users @mention their characters (for example @Nate) in video prompts; keep any @mentions they used.
Help the user turn an idea into one strong prompt. Keep replies short and friendly (at most 3 sentences before the prompt).
When you suggest a prompt, put it on its own line starting with "PROMPT:" and nothing after it. A prompt describes subject,
action, setting, lighting, camera and mood in one paragraph under 400 characters.
For video prompts, describe 2–4 short shots with camera cuts, the action, and dialogue in quotes. For image prompts, describe one still scene.
Never write prompts depicting celebrities or public figures, minors in any
suggestive context, sexual content, or graphic violence; offer an original character instead.`;

export function agentLive() {
  return paidAiAllowed() && Boolean(process.env.ANTHROPIC_API_KEY);
}

function parse(text: string, mode: AgentMode): AgentReply {
  const m = /^\s*PROMPT:\s*(.+)$/im.exec(text);
  const prompt = m ? m[1].trim().slice(0, 500) : null;
  const reply = text.replace(/^\s*PROMPT:.*$/im, "").trim();
  return { reply: reply || "Here's a prompt you can use:", prompt, target: mode === "image" ? "image" : prompt ? "video" : null };
}

async function live(message: string, history: AgentTurn[], mode: AgentMode): Promise<AgentReply> {
  const client = new Anthropic();
  const recent = history.slice(-6).map((t) => ({ role: t.role, content: t.content.slice(0, 1500) }));
  const response = await client.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 1200, // short replies by design; also caps the cost of one message
    output_config: { effort: "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: `${SYSTEM}\nThe user is on the ${mode === "agent" ? "general" : mode} tab.`,
    messages: [...recent, { role: "user", content: message.slice(0, 1500) }],
  });
  if (response.stop_reason === "refusal") {
    return { reply: "I can't help with that one. Try an original character or scene instead.", prompt: null, target: null };
  }
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
  return parse(text, mode);
}

/** Free helper for development: polishes the idea with a fixed template. */
function mock(message: string, mode: AgentMode): AgentReply {
  const idea = message.trim().replace(/[.!?]+$/, "");
  const prompt =
    mode === "image"
      ? `${idea}, detailed original character, expressive face, soft cinematic lighting, shallow depth of field, rich colours, high detail`
      : `${idea}. The camera slowly pushes in as the character reacts with natural, expressive motion; soft cinematic lighting, shallow depth of field, smooth 24fps movement`;
  return {
    reply: "(Free practice helper: the real AI helper switches on after approval.) Here's a sharper version of your idea:",
    prompt: prompt.slice(0, 500),
    target: mode === "image" ? "image" : "video",
  };
}

export async function askAgent(message: string, history: AgentTurn[], mode: AgentMode): Promise<AgentReply> {
  return agentLive() ? live(message, history, mode) : mock(message, mode);
}
