import "server-only";
import { createClient } from "@supabase/supabase-js";
import { promises as fs } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./datadir";
import { isCaptionStyle } from "./captionStyles";
import type { GenOutput, Generation } from "./store";
import { SUPABASE_URL } from "./supabase/env";

const BUCKET = "creations";
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

function storage() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !secret) return null;
  return createClient(SUPABASE_URL, secret, { auth: { persistSession: false } }).storage.from(BUCKET);
}

export const UPLOAD_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

/** Saves an image the user uploaded (a photo to make a character from, or a place or prop for a video). Returns its URL. */
export async function saveUpload(userId: string, data: Buffer, type: string): Promise<string> {
  const ext = UPLOAD_TYPES[type];
  const name = `${crypto.randomUUID()}.${ext}`;
  const s = storage();
  if (s) {
    const key = `${userId}/uploads/${name}`;
    const { error } = await s.upload(key, data, { contentType: type, upsert: false });
    if (error) throw error;
    return s.getPublicUrl(key).data.publicUrl;
  }
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), data);
  return `/api/files/${name}`;
}

export async function readLocalUpload(name: string): Promise<Buffer | null> {
  if (!/^[\w-]+\.(png|jpg|webp)$/.test(name)) return null;
  return fs.readFile(path.join(UPLOAD_DIR, name)).catch(() => null);
}

/**
 * AI providers only keep results for a while, so finished files are copied into our own storage.
 * Placeholder (mock) results and local development without Supabase keep the original URL.
 */
export async function persistOutput(gen: Generation, out: GenOutput): Promise<GenOutput> {
  const s = storage();
  if (!s || !/^https:\/\//.test(out.url)) return out;
  try {
    const r = await fetch(out.url, { signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error(`download ${r.status}`);
    // Some providers send application/octet-stream: trust our own idea of what the file is then.
    const sent = r.headers.get("content-type") ?? "";
    const type = sent.startsWith(out.kind === "video" ? "video/" : "image/") ? sent : out.kind === "video" ? "video/mp4" : "image/png";
    const ext = type.includes("mp4") ? "mp4" : type.includes("webp") ? "webp" : type.includes("jpeg") ? "jpg" : "png";
    const key = `${gen.user_id}/${gen.id}.${ext}`;
    let data: Buffer = Buffer.from(await r.arrayBuffer());
    let captioned: GenOutput["captioned"];
    const style = gen.params.captions;
    if (out.kind === "video" && isCaptionStyle(style)) {
      // Captions are an extra: if drawing them fails, the video is still delivered without them.
      try {
        const { captionVideo } = await import("./captions");
        const names = (Array.isArray(gen.params.refs) ? gen.params.refs : []).map((x) => String((x as { name?: unknown }).name ?? "")).filter(Boolean);
        const withCaptions = await captionVideo(data, style, names);
        captioned = withCaptions ? "yes" : "no-speech";
        if (withCaptions) data = withCaptions;
      } catch (e) {
        console.error("captions", gen.id, e);
        captioned = "failed";
      }
    }
    const { error } = await s.upload(key, data, { contentType: type, upsert: true });
    if (error) throw error;
    return { ...out, url: s.getPublicUrl(key).data.publicUrl, ...(captioned ? { captioned } : {}) };
  } catch (e) {
    console.error("persist output", gen.id, e);
    return out; // keep the provider's URL rather than lose the result
  }
}

