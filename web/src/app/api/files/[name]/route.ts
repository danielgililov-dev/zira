import { NextResponse, type NextRequest } from "next/server";
import { readLocalUpload } from "@/lib/files";

/** Serves images uploaded in local development (production stores them in Supabase Storage). */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/files/[name]">) {
  const { name } = await ctx.params;
  const data = await readLocalUpload(name);
  if (!data) return NextResponse.json({ detail: "Not found" }, { status: 404 });
  const type = name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
  return new NextResponse(new Uint8Array(data), { headers: { "Content-Type": type, "Cache-Control": "private, max-age=86400" } });
}
