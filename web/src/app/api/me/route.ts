import { NextResponse } from "next/server";
import { loadProfile, toMe } from "@/lib/account";
import { aiLive } from "@/lib/ai";
import { getStripe } from "@/lib/billing";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  const flags = { billing: Boolean(getStripe()), aiLive: aiLive() };
  if (!user) return NextResponse.json({ signedIn: false, ...flags });
  const p = await loadProfile(user);
  return NextResponse.json({ ...toMe(user, p), ...flags });
}
