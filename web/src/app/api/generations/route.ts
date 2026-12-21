import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { getStore, type GenStatus } from "@/lib/store";
import type { ToolKey } from "@/lib/plans";

const TOOLS = new Set(["character", "image", "video", "talking", "story"]); // talking and story: old creations only

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json([], { status: 401 });
  const tool = req.nextUrl.searchParams.get("tool");
  const status = req.nextUrl.searchParams.get("status");
  const list = await getStore().listGenerations(user.id, {
    tool: tool && TOOLS.has(tool) ? (tool as ToolKey) : undefined,
    status: status === "succeeded" ? (status as GenStatus) : undefined,
  });
  return NextResponse.json(list);
}
