export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
/** Sign-in is on when Supabase is configured. Without it the app runs as one local dev user. */
export const AUTH_ENABLED = Boolean(SUPABASE_URL && SUPABASE_KEY);
