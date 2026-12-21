import type { NextRequest } from "next/server";

/** Placeholder art returned by the free mock provider. Clearly labelled so nobody mistakes it for a real result. */
function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function figure(x: number, y: number, s: number, fill: string, turn = 0) {
  // a simple standing figure; turn squashes it to suggest side / back views
  const w = 1 - Math.abs(turn) * 0.45;
  return `<g transform="translate(${x} ${y}) scale(${s * w} ${s})" fill="${fill}">
    <circle cx="0" cy="-150" r="34"/>
    <path d="M-52 -104 Q0 -124 52 -104 L62 10 Q0 22 -62 10 Z"/>
    <rect x="-46" y="6" width="38" height="150" rx="16"/><rect x="8" y="6" width="38" height="150" rx="16"/>
    <rect x="-84" y="-100" width="26" height="110" rx="13"/><rect x="58" y="-100" width="26" height="110" rx="13"/>
  </g>`;
}

export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const seed = hash(q.get("seed") ?? "zira");
  const tool = q.get("tool") ?? "image";
  const label = esc((q.get("label") ?? "").slice(0, 40));
  const aspect = q.get("aspect") ?? "";
  const [w, h] = tool === "character" ? [1600, 900] : aspect === "1:1" ? [1024, 1024] : aspect === "4:5" ? [1024, 1280] : aspect === "16:9" ? [1600, 900] : [900, 1600];
  const hue = seed % 360;
  const c1 = `hsl(${hue} 70% 62%)`;
  const c2 = `hsl(${(hue + 60) % 360} 75% 60%)`;
  const body = `hsl(${(hue + 200) % 360} 35% 22%)`;

  const art =
    tool === "character"
      ? figure(380, 560, 2.1, body) +
        [0.5, 1, -1, 0.5].map((t, i) => figure(880 + (i % 2) * 300, 330 + Math.floor(i / 2) * 380, 1.05, body, t)).join("")
      : figure(w / 2, h * 0.62, Math.min(w, h) / 380, body);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
  <rect width="100%" height="100%" fill="#ece9f3"/>
  <rect width="100%" height="100%" fill="url(#g)" opacity=".35"/>
  ${art}
  <rect x="24" y="24" rx="18" width="${Math.min(w - 48, 560)}" height="72" fill="#0c0c10" opacity=".78"/>
  <text x="48" y="70" font-family="Inter,Arial,sans-serif" font-size="30" font-weight="700" fill="#fff">PREVIEW · ${label || tool}</text>
</svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=31536000, immutable" } });
}
