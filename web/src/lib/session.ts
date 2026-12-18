import "server-only";
import { AUTH_ENABLED } from "./supabase/env";
import { createSupabaseServer } from "./supabase/server";

export interface SessionUser {
  id: string;
  email: string | null;
}

/** A fixed id so the local store and a real database never mix it up with a real account. */
export const LOCAL_USER: SessionUser = { id: "00000000-0000-0000-0000-00000000dev1", email: null };

/**
 * Without Supabase keys the app runs as one shared local user, which is fine on your own computer but not on the
 * internet, so a production build refuses it unless ZIRA_ALLOW_NO_AUTH=1.
 */
const LOCAL_MODE_ALLOWED = process.env.NODE_ENV !== "production" || process.env.ZIRA_ALLOW_NO_AUTH === "1";

/** The signed-in user (verified JWT claims), the local dev user when auth is off, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (!AUTH_ENABLED) return LOCAL_MODE_ALLOWED ? LOCAL_USER : null;
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase!.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
}

/** Owners (ZIRA_OWNER_USERS, comma-separated emails) can generate without a plan and are never charged credits. */
export function isOwner(user: SessionUser) {
  const owners = (process.env.ZIRA_OWNER_USERS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(user.email && owners.includes(user.email.toLowerCase()));
}
