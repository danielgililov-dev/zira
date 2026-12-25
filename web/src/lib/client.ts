"use client";

import type { Me } from "./account";
import type { Generation } from "./store";

export type { Generation };
export type MeResponse = ({ signedIn: false } | Me) & { billing: boolean; aiLive: boolean; agentLive?: boolean };

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, {
    ...init,
    headers: init?.body instanceof FormData ? init.headers : { "Content-Type": "application/json", ...init?.headers },
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(data.detail ?? `Request failed (${r.status})`, r.status, data.code);
  return data as T;
}

export const post = <T,>(path: string, body: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(body) });

/**
 * Saves a creation. On phones it opens the share sheet ("Save Video" / "Save Image" puts it in Photos, or send it
 * anywhere); elsewhere the file downloads. Files live in Supabase storage, whose `?download=` makes any browser save
 * the file instead of playing it.
 */
export async function download(url: string, name: string) {
  const ext = /\.(mp4|webm|mov|png|jpe?g|webp)(?:\?|$)/i.exec(url)?.[1]?.toLowerCase() ?? "mp4";
  const file = /\.\w{3,4}$/.test(name) ? name : `${name}.${ext}`;
  const direct = /\/storage\/v1\/object\/public\//.test(url) ? `${url}${url.includes("?") ? "&" : "?"}download=${encodeURIComponent(file)}` : url;
  const phone = typeof navigator !== "undefined" && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  if (phone && typeof navigator.share === "function") {
    try {
      const blob = await (await fetch(url)).blob();
      const shared = new File([blob], file, { type: blob.type || (ext === "mp4" ? "video/mp4" : `image/${ext === "jpg" ? "jpeg" : ext}`) });
      if (navigator.canShare?.({ files: [shared] })) {
        await navigator.share({ files: [shared] });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // they closed the share sheet
    }
  }
  const a = document.createElement("a");
  a.href = direct;
  a.download = file;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** A video URL that makes phones (iPhone Safari especially) show the first frame instead of a black box. */
export function videoPreview(url: string) {
  return url.includes("#") ? url : `${url}#t=0.1`;
}
