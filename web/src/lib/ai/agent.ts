import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { paidAiAllowed } from "./index";
import { BRIEF_MOODS, type Brief } from "../brief";
import { exampleList } from "../examples";
import { imagePromptFrom, storyIdeas, storyPrompt } from "./storyteller";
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
  return `Write one ${mood} video prompt for a ${b.seconds}-second ${SHAPE_WORDS[b.shape]} cartoon video, packed with action ` +
    `and dialogue for the whole ${b.seconds} seconds, based on the idea below. Follow any places the idea names; otherwise choose ` +
    `whatever settings suit the story best.`;
}

const SYSTEM = `You are Zira's prompt helper. Zira makes 3D animated cartoon characters, images and short animated videos
(the look of a big-studio animated feature film) with voices, lip-sync and sound. Users @mention their characters
(for example @Nate); always keep every @mention they used, and use the names given in the context line.
Help the user turn an idea into one strong, ready-to-use prompt. Keep the reply short and friendly (one or two
sentences before the prompt). Put the prompt on its own line starting with "PROMPT:" and nothing after it.

Video prompts read like the cartoon shorts that go viral on TikTok and Reels: a hook in the first shot, a clear little
story with an emotional or funny arc, and a payoff or twist at the end. Write them as numbered shots in one paragraph
("Shot 1: … Shot 2: …") and PACKED: a new beat every 2–3 seconds of the video length you're given (5 seconds: 2
shots, 10 seconds: 4, 15 seconds: 6, 20 seconds: 8, 30 seconds: 10). Never leave dead air: every shot has action,
and almost every shot has someone speaking a short, punchy line in quotes, saying who speaks, so the lip-sync has
something to say. Use drama, chaos, reactions, a setback and a surprise; make it funny or moving, never flat. Each
shot says who is in it, what happens and the camera (wide, close-up reaction, slow motion, smash cut). Mention the
setting and the lighting once. Length: roughly 80–100 characters per second of video, never over 1,900 characters.

Image prompts describe one still moment in a single sentence or two (under 450 characters): who, what they're doing,
where, the mood and the light.

Never write prompts depicting real celebrities or public figures, characters or franchises owned by other companies
(Disney, Pixar, Nintendo, Marvel, DC, anime, games and so on), minors in any suggestive context, sexual content,
hate symbols, self-harm, or graphic or real-world violence; if asked, write the same idea with an original character
instead. Cartoon action, slapstick and villains are fine.`;

export function agentLive() {
  return paidAiAllowed() && Boolean(process.env.ANTHROPIC_API_KEY);
}

function parse(text: string, mode: AgentMode): AgentReply {
  const m = /^\s*PROMPT:\s*(.+)$/im.exec(text);
  const prompt = m ? m[1].trim().slice(0, mode === "image" ? 500 : 2000) : null;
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
    max_tokens: 2500, // short replies by design; also caps the cost of one message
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

/** Free helper (no Claude key): a themed, length-aware story builder. See storyteller.ts. */
function mock(message: string, mode: AgentMode, brief: Brief | null): AgentReply {
  // The Prompt page adds "Starring my characters: @A, @B."; the tools send a context line first
  // ("A 20-second 9:16 video. Characters/images: @Nate, @Maya.").
  const cast = /\n\nStarring my characters: (.+)\.$/.exec(message);
  let body = cast ? message.slice(0, cast.index) : message;
  let names = cast ? [...cast[1].matchAll(/@([\w-]+)/g)].map((x) => x[1]) : [];
  let seconds: number = brief?.seconds ?? 10;
  const [first, ...rest] = body.split("\n\n");
  if (rest.length && /^A [\w:-]+/.test(first)) {
    body = rest.join("\n\n");
    seconds = Number(/(\d+)-second/.exec(first)?.[1] ?? seconds);
    names = [...first.matchAll(/@([\w-]+)/g)].map((x) => x[1]);
  }
  const idea = body.trim();
  const image = brief ? brief.kind === "image" : mode === "image";
  const target = image ? "image" : "video";

  if (brief?.kind === "ideas") return { reply: "Three ways to take it:", prompt: null, target: null, ideas: storyIdeas(idea, names) };
  if (/^surprise me/i.test(idea)) {
    const pool = exampleList(image ? "image" : "video", names, seconds);
    return { reply: "Here's an idea to start from:", prompt: pool[Math.floor(Math.random() * pool.length)], target };
  }
  const prompt = image
    ? imagePromptFrom(idea, names)
    : storyPrompt(idea, names, seconds, brief?.mood ?? "funny");
  return { reply: "Here's your prompt (tap again for a different take):", prompt: prompt.slice(0, image ? 500 : 2000), target };
}

export async function askAgent(message: string, history: AgentTurn[], mode: AgentMode, brief: Brief | null = null): Promise<AgentReply> {
  return agentLive() ? live(message, history, mode, brief) : mock(message, mode, brief);
}
