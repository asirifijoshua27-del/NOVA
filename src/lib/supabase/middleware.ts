import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "./config";

const PROTECTED_PREFIXES = ["/dashboard", "/admin", "/checkout", "/learning"];

// Set only by this middleware, after a real verified user comes back from
// Supabase's own auth server — never trust these if a client sent them.
const USER_ID_HEADER = "x-auth-user-id";
const USER_EMAIL_HEADER = "x-auth-user-email";

export async function updateSession(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    // No Supabase project connected yet — let protected routes render their
    // own "not configured" message instead of redirecting into a dead end.
    return NextResponse.next({ request });
  }

  // getUser() can rotate the session's cookies mid-call (setAll below) — a
  // single final response is built at the end from this queue, rather than
  // constructing a fresh NextResponse more than once, so a later step (the
  // user-id header below) can never silently drop a cookie refresh an
  // earlier step already queued.
  let cookiesToForward: { name: string; value: string; options?: CookieOptions }[] = [];

  const supabase = createServerClient(supabaseUrl!, supabaseAnonKey!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        cookiesToForward = cookiesToSet;
      },
    },
  });

  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));

  function buildResponse(userHeaders?: { id: string; email: string }) {
    // Hand an already-verified user to the page via request headers, so
    // getAuthUser() doesn't need to call getUser() a second time itself —
    // strip any client-supplied value first so these can only ever reflect
    // what this middleware just verified, never something the request sent.
    const headers = new Headers(request.headers);
    headers.delete(USER_ID_HEADER);
    headers.delete(USER_EMAIL_HEADER);
    if (userHeaders) {
      headers.set(USER_ID_HEADER, userHeaders.id);
      headers.set(USER_EMAIL_HEADER, userHeaders.email);
    }

    const response = NextResponse.next({ request: { headers } });
    for (const { name, value, options } of cookiesToForward) {
      response.cookies.set(name, value, options);
    }
    return response;
  }

  // The proxy runs on almost every route, so a Supabase outage must not take
  // the whole site down with it — only protected routes are affected, and
  // they fail closed (redirect to login) rather than 500.
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (isProtected && !user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (pathname.startsWith("/admin") && user) {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (error) {
        console.error("proxy: failed to load profile for admin check:", error.message);
      }

      if (profile?.role !== "admin") {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
    }

    return buildResponse(user ? { id: user.id, email: user.email ?? "" } : undefined);
  } catch (err) {
    console.error("proxy: Supabase request failed:", err);
    if (isProtected) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return buildResponse();
  }
}
