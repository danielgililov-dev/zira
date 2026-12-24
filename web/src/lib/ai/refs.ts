import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "../datadir";

/** The AI service must be able to fetch a reference picture: local dev files are sent inline as data URIs. */
export async function publicUrl(url: string): Promise<string> {
  const m = /^\/api\/files\/([\w.-]+)$/.exec(url);
  if (!m) return url;
  const file = path.join(DATA_DIR, "uploads", m[1]);
  const buf = await fs.readFile(file);
  const type = m[1].endsWith(".png") ? "image/png" : m[1].endsWith(".webp") ? "image/webp" : "image/jpeg";
  return `data:${type};base64,${buf.toString("base64")}`;
}
