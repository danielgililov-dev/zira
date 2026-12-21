import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { paidAiAllowed } from "./index";
import { BRIEF_MOODS, type Brief } from "../brief";
export { readBrief } from "../brief";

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
  ideas?: string[]; // story ideas, when asked for them
}

const SHAPE_WORDS: Record<Brief["shape"], string> = { "9:16": "vertical 9:16", "1:1": "square 1:1", "16:9": "wide 16:9" };

/** Turns the form into the instruction sent with the user's idea. */
function briefText(b: Brief) {
  const mood = BRIEF_MOODS[b.mood].toLowerCase();
  if (b.kind === "ideas") {
    return `Give exactly 3 different ${mood} story ideas for short cartoon videos based on the idea below. Put each on its own line ` +
      `starting with "IDEA:" (one or two sentences each). No PROMPT line.`;
  }
  if (b.kind === "image") {
    return `Write one ${mood} image prompt for a ${SHAPE_WORDS[b.shape]} cartoon still, based on the idea below.`;
  }
  return `Write one ${mood} video prompt for a ${b.seconds}-second ${SHAPE_WORDS[b.shape]} cartoon video with ${b.scenes} ` +
    `scene${b.scenes > 1 ? "s" : ""} (camera cuts between them), based on the idea below.`;
}

const SYSTEM = `You are Zira's prompt helper. Zira makes 3D cartoon characters, cartoon images and short animated cartoon videos
with voices, lip-sync and sound. Users @mention their characters (for example @Nate) in video prompts; keep any @mentions they used.
Help the user turn an idea into one strong prompt. Keep replies short and friendly (at most 3 sentences before the prompt).
When you suggest a prompt, put it on its own line starting with "PROMPT:" and nothing after it. A prompt describes subject,
action, setting, lighting, camera and mood in one paragraph under 900 characters.
For video prompts, describe 2–4 short shots with camera cuts, the action, and dialogue in quotes. For image prompts, describe one still scene.
Never write prompts depicting celebrities or public figures, minors in any
suggestive context, sexual content, or graphic violence; offer an original character instead.`;

export function agentLive() {
  return paidAiAllowed() && Boolean(process.env.ANTHROPIC_API_KEY);
}

function parse(text: string, mode: AgentMode): AgentReply {
  const m = /^\s*PROMPT:\s*(.+)$/im.exec(text);
  const prompt = m ? m[1].trim().slice(0, 1200) : null;
  const ideas = [...text.matchAll(/^\s*IDEA:\s*(.+)$/gim)].map((x) => x[1].trim().slice(0, 400)).slice(0, 3);
  const reply = text.replace(/^\s*(PROMPT|IDEA):.*$/gim, "").trim();
  return {
    reply: reply || (ideas.length ? "Here are three ideas:" : "Here's a prompt you can use:"),
    prompt, target: mode === "image" ? "image" : prompt ? "video" : null, ...(ideas.length ? { ideas } : {}),
  };
}

async function live(message: string, history: AgentTurn[], mode: AgentMode, brief: Brief | null): Promise<AgentReply> {
  const client = new Anthropic();
  const recent = history.slice(-6).map((t) => ({ role: t.role, content: t.content.slice(0, 1500) }));
  const response = await client.beta.messages.create({
    model: "claude-opus-5-6",
    max_tokens: 1200, // short replies by design; also caps the cost of one message
    output_config: { effort: "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: `${SYSTEM}\nThe user is on the ${mode === "agent" ? "general" : mode} tab.`,
    messages: [...recent, { role: "user", content: brief ? `${briefText(brief)}\n\nIdea: ${message.slice(0, 1500)}` : message.slice(0, 1500) }],
  });
  if (response.stop_reason === "refusal") {
    return { reply: "I can't help with that one. Try an original character or scene instead.", prompt: null, target: null };
  }
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
  // Thinking counts toward max_tokens: if it ran out before writing anything, fail so the credits are refunded.
  if (!text.trim()) throw new Error(`agent returned no text (stop_reason ${response.stop_reason})`);
  return parse(text, mode);
}

const MOCK_TONE: Record<Brief["mood"], string> = {
  funny: "big comic reactions, bouncy timing and a silly twist at the end",
  cinematic: "sweeping camera moves, dramatic lighting and a slow push-in on the hero",
  emotional: "soft warm light, quiet close-ups and a heartfelt moment",
  epic: "huge scale, fast cuts, wind and a triumphant final shot",
};

/** Free helper for development: polishes the idea with a fixed template. */
function mock(message: string, mode: AgentMode, brief: Brief | null): AgentReply {
  const idea = message.trim().replace(/[.!?]+$/, "");
  const note = "(Free practice helper: the real AI helper switches on after approval.)";
  if (brief?.kind === "ideas") {
    return {
      reply: `${note} Three ways to take it:`, prompt: null, target: null,
      ideas: [
        `${idea}, but everything that can go wrong does, one disaster after another.`,
        `${idea}, told from the point of view of the smallest character in the room.`,
        `${idea}, and it turns out to be a dream until the very last second.`,
      ],
    };
  }
  if (brief) {
    const shots = brief.kind === "video" && brief.scenes > 1
      ? ` ${brief.scenes} shots: an establishing wide shot, ${brief.scenes > 2 ? "a close-up of the reaction, " : ""}then the payoff.`
      : "";
    return {
      reply: `${note} Here's your prompt:`,
      prompt: `${idea}. ${MOCK_TONE[brief.mood]}.${shots} ${SHAPE_WORDS[brief.shape]} framing${brief.kind === "video" ? `, about ${brief.seconds} seconds` : ""}.`,
      target: brief.kind === "image" ? "image" : "video",
    };
  }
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

export async function askAgent(message: string, history: AgentTurn[], mode: AgentMode, brief: Brief | null = null): Promise<AgentReply> {
  return agentLive() ? live(message, history, mode, brief) : mock(message, mode, brief);
}
