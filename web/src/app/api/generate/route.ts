import { NextResponse, type NextRequest } from "next/server";
import { checkAccess, loadProfile } from "@/lib/account";
import { checkRequest, GenError, startGeneration, type GenRequest } from "@/lib/generate";
import { getSessionUser } from "@/lib/session";

/** Pictures are made while the request waits (up to about a minute for character sheets). */
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ detail: "Please sign in.", code: "signin" }, { status: 401 });
  try {
    const checked = checkRequest((await req.json()) as GenRequest);
    const profile = await loadProfile(user);
    const problem = checkAccess(user, profile, checked.credits);
    if (problem === "plan") return NextResponse.json({ detail: "Choose a plan to start creating.", code: "plan" }, { status: 402 });
    if (problem === "credits") {
      return NextResponse.json({ detail: `This needs ${checked.credits} credits.`, code: "credits" }, { status: 402 });
    }
    const gen = await startGeneration(user, checked);
    return NextResponse.json(gen);
  } catch (e) {
    if (e instanceof GenError) return NextResponse.json({ detail: e.message, code: e.code }, { status: e.status });
    console.error("generate", e);
    return NextResponse.json({ detail: "Something went wrong. Please try again." }, { status: 500 });
  }
}
