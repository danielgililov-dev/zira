import { NextResponse, type NextRequest } from "next/server";
import { refreshGeneration } from "@/lib/generate";
import { getSessionUser } from "@/lib/session";
import { getStore } from "@/lib/store";

// Finishing a video can draw captions onto it (ffmpeg), which takes a little while.
export const maxDuration = 300;

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/generations/[id]">) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ detail: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  const gen = await getStore().getGeneration(user.id, id);
  if (!gen) return NextResponse.json({ detail: "Not found" }, { status: 404 });
  return NextResponse.json(await refreshGeneration(user.id, gen));
}

export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/generations/[id]">) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ detail: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  await getStore().deleteGeneration(user.id, id);
  return NextResponse.json({ ok: true });
}
