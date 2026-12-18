"use client";

import type { Me } from "./account";
import type { Generation } from "./store";

export type { Generation };
export type MeResponse = ({ signedIn: false } | Me) & { billing: boolean; aiLive: boolean };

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

export function download(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.target = "_blank";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
