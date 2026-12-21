/**
 * A first, cheap content gate before anything is sent to a paid model (the models also run their own safety checks).
 * Blocks sexual content, minors in any sexual context, and prompts that name real people. Real people are the most
 * common reason AI video apps get takedown notices and lose their payment account.
 */
const SEXUAL = /\b(nude|nudes|naked|nsfw|porn\w*|sex(?:ual|y)?|explicit|topless|undress\w*|lingerie|onlyfans|hentai|fetish|erotic\w*)\b/i;
const MINOR = /\b(child|children|kid|kids|minor|underage|teen|teenage|loli|schoolgirl|schoolboy|toddler|baby)\b/i;
const VIOLENT = /\b(gore|behead\w*|dismember\w*|mutilat\w*|torture)\b/i;
const REAL_PERSON = /\b(celebrity|celebrities|famous (?:person|singer|actor|rapper|youtuber|streamer)|look(?:s|ing)? (?:exactly )?like [A-Z][a-z]+ [A-Z][a-z]+|deepfake|real person|president|prime minister|taylor swift|elon musk|donald trump|joe biden|kim kardashian|mrbeast|mr beast|ishowspeed|kai cenat|drake|beyonce|rihanna|cristiano ronaldo|lionel messi|lebron james)\b/i;

export function checkPrompt(text: string): string | null {
  if (SEXUAL.test(text) && MINOR.test(text)) return "This request isn't allowed.";
  if (SEXUAL.test(text)) return "Zira doesn't make sexual or nude content.";
  if (VIOLENT.test(text)) return "Zira doesn't make graphic violence.";
  if (REAL_PERSON.test(text)) return "Zira doesn't make celebrities or public figures. Use your own character, or a photo of yourself, instead.";
  return null;
}
