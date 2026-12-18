import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { getStore } from "@/lib/store";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ detail: "Please sign in." }, { status: 401 });
  await getStore().profile(user.id, user.email);
  await getStore().updateProfile(user.id, { onboarded: true });
  return NextResponse.json({ ok: true });
}
