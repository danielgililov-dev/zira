import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_ENABLED, SUPABASE_KEY, SUPABASE_URL } from "./lib/supabase/env";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/** Blocks state-changing API calls sent from other websites (CSRF). Stripe's webhook is excluded by the matcher. */
function crossSiteWrite(request: NextRequest): boolean {
  if (SAFE.has(request.method) || !request.nextUrl.pathname.startsWith("/api/")) return false;
  if (request.headers.get("sec-fetch-site") === "cross-site") return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== (request.headers.get("x-forwarded-host") ?? request.headers.get("host"));
  } catch {
    return true;
  }
}

/**
 * Pages that need an account. Signed-out visitors are sent to sign up first, then brought back to the page they wanted.
 * Pricing, the tutorial, contact and legal pages stay public.
 */
const PRIVATE = ["/home", "/video", "/character", "/image", "/explore", "/prompt", "/create", "/start", "/creations", "/billing"];

/** Refreshes the Supabase session cookie on every request and sends signed-out visitors of private pages to sign up (/login). */
export async function proxy(request: NextRequest) {
  if (crossSiteWrite(request)) {
    return NextResponse.json({ detail: "Request blocked." }, { status: 403 });
  }
  if (!AUTH_ENABLED) return NextResponse.next();
  const path = request.nextUrl.pathname;
  // A sign-in link that came back to the home page instead of /auth/callback: finish signing in there.
  const code = request.nextUrl.searchParams.get("code");
  if (path === "/" && code) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    url.search = `?code=${encodeURIComponent(code)}&next=/home`;
    return NextResponse.redirect(url);
  }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims && PRIVATE.some((p) => path.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  // Signed in: the studio is home. The landing page stays at /?about for anyone who wants it.
  if (data?.claims && path === "/" && !request.nextUrl.searchParams.has("about")) {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/stripe/webhook|mock/|.*\\.(?:png|jpg|svg|ico|mp4|webp)$).*)"],
};
