/**
 * Finds a script the user wrote themselves: numbered lines such as
 *   1. (Thrift store, holding a jacket) "I bought a five-dollar jacket today…"
 * The words in quotes are spoken exactly as written; the part in brackets is what we see. Shared by server and browser.
 */
export interface ScriptLine {
  line: string;
  hint: string | null;
}

export function userScript(prompt: string): ScriptLine[] {
  const out: ScriptLine[] = [];
  for (const raw of prompt.split(/\r?\n/)) {
    const m = /^\s*\d{1,2}\s*[.):-]\s*(.+)$/.exec(raw);
    if (!m) continue;
    let rest = m[1].trim();
    let hint: string | null = null;
    const h = /^\(([^)]*)\)\s*/.exec(rest);
    if (h) {
      hint = h[1].trim() || null;
      rest = rest.slice(h[0].length);
    }
    const q = /^["“](.+)["”]\s*$/.exec(rest);
    const line = (q ? q[1] : rest).replace(/\s+/g, " ").trim();
    if (line) out.push({ line, hint });
  }
  return out.length >= 2 ? out : [];
}

/** Length of the clip that holds a spoken line (Veo makes 4, 6 or 8 s clips; ~3 words a second with room to act). */
export function clipSecondsFor(line: string): 4 | 6 | 8 {
  const words = line.trim() ? line.trim().split(/\s+/).length : 0;
  return words <= 11 ? 4 : words <= 17 ? 6 : 8;
}
