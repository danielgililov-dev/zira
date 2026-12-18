"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, download, type Generation } from "@/lib/client";
import { IconDownload, IconFilm, IconTrash } from "./Icons";

const TABS = [
  { key: "", label: "All" },
  { key: "character", label: "Characters" },
  { key: "image", label: "Images" },
  { key: "video", label: "Videos" },
  { key: "talking", label: "Talking" },
  { key: "story", label: "Full videos" },
];

export function CreationsView() {
  const [tab, setTab] = useState("");
  const [items, setItems] = useState<Generation[] | null>(null);

  const load = useCallback(async () => {
    const list = await api<Generation[]>(`/api/generations${tab ? `?tool=${tab}` : ""}`).catch(() => []);
    // Ask the server to update any job still running (it checks the AI provider).
    const fresh = await Promise.all(
      list.map((g) => (g.status === "running" || g.status === "queued" ? api<Generation>(`/api/generations/${g.id}`).catch(() => g) : g)),
    );
    setItems(fresh);
  }, [tab]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reload when the tab changes
    load();
  }, [load]);
  useEffect(() => {
    if (!items?.some((g) => g.status === "running" || g.status === "queued")) return;
    const t = setTimeout(load, 4000);
    return () => clearTimeout(t);
  }, [items, load]);

  const remove = async (g: Generation) => {
    if (!confirm("Delete this creation? This can't be undone.")) return;
    await api(`/api/generations/${g.id}`, { method: "DELETE" });
    setItems((list) => list?.filter((x) => x.id !== g.id) ?? null);
  };

  return (
    <div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`shrink-0 rounded-full px-4 py-2 font-semibold ${tab === t.key ? "btn-grad" : "pill text-muted"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {!items ? (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-panel" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-line bg-panel p-10 text-center">
          <p className="text-lg">Nothing here yet.</p>
          <Link href="/character" className="btn-grad mt-5 inline-block rounded-2xl px-6 py-3">Create your first character</Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
          {items.map((g) => (
            <div key={g.id} className="overflow-hidden rounded-2xl border border-line bg-panel">
              <div className="relative aspect-[3/4] bg-[#1f1f26]">
                {g.status === "succeeded" && g.output ? (
                  g.output.kind === "video" ? (
                    <video src={g.output.url} muted loop playsInline controls className="h-full w-full object-cover" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={g.output.url} alt={g.name ?? g.prompt} className="h-full w-full object-cover" />
                  )
                ) : g.status === "failed" ? (
                  <div className="grid h-full place-items-center p-4 text-center text-sm text-amber">{g.error ?? "Failed"}</div>
                ) : (
                  <div className="grid h-full place-items-center">
                    <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-white/15 border-t-pink" />
                  </div>
                )}
                <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold capitalize">{g.tool}</span>
              </div>
              <div className="p-3">
                <div className="truncate font-semibold">{g.name ?? g.prompt}</div>
                <div className="mt-2 flex gap-1.5">
                  {g.status === "succeeded" && g.output && (
                    <button onClick={() => download(g.output!.url, `zira-${g.tool}-${g.id.slice(0, 8)}`)} className="rounded-lg bg-white/[.07] p-2" aria-label="Download"><IconDownload className="h-4 w-4" /></button>
                  )}
                  {g.status === "succeeded" && g.output?.kind === "image" && (
                    <Link href={`/video?ref=${g.id}`} className="rounded-lg bg-white/[.07] p-2" aria-label="Make a video"><IconFilm className="h-4 w-4" /></Link>
                  )}
                  <button onClick={() => remove(g)} className="ml-auto rounded-lg bg-white/[.07] p-2 text-muted" aria-label="Delete"><IconTrash className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
