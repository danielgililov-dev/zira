import "server-only";
import { createClient } from "@supabase/supabase-js";
import { promises as fs } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./datadir";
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

/** Saves an image the user uploaded (to use as a video start frame or a talking face). Returns its URL. */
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
    const { error } = await s.upload(key, Buffer.from(await r.arrayBuffer()), { contentType: type, upsert: true });
    if (error) throw error;
    return { ...out, url: s.getPublicUrl(key).data.publicUrl };
  } catch (e) {
    console.error("persist output", gen.id, e);
    return out; // keep the provider's URL rather than lose the result
  }
}

let silence: Promise<string | null> | null = null;

/** 8 s of silence (16 kHz mono WAV), as a public file the AI tools can fetch: used to pad short voice lines. */
export function silenceUrl(): Promise<string | null> {
  if (process.env.STORY_SILENCE_URL) return Promise.resolve(process.env.STORY_SILENCE_URL);
  silence ??= (async () => {
    const s = storage();
    if (!s) return null;
    const rate = 16000, seconds = 8, bytes = rate * seconds * 2;
    const wav = Buffer.alloc(44 + bytes);
    wav.write("RIFF", 0); wav.writeUInt32LE(36 + bytes, 4); wav.write("WAVE", 8);
    wav.write("fmt ", 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
    wav.write("data", 36); wav.writeUInt32LE(bytes, 40);
    const key = "static/silence-8s.wav";
    const { error } = await s.upload(key, wav, { contentType: "audio/wav", upsert: true });
    if (error) {
      console.error("silence upload", error);
      return null;
    }
    return s.getPublicUrl(key).data.publicUrl;
  })().catch((e) => {
    console.error("silence upload", e);
    silence = null;
    return null;
  });
  return silence;
}
