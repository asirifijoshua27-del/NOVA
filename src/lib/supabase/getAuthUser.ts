import { connection } from "next/server";
import { headers } from "next/headers";
import { isSupabaseConfigured } from "./config";
import { createClient } from "./server";

export type AuthUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: "customer" | "admin";
};

// src/lib/supabase/middleware.ts already calls supabase.auth.getUser() once
// per request (re-validating the session against Supabase's own auth
// server — the expensive, trustworthy part) and hands the result down via
// these two headers. Using them here avoids a second, redundant getUser()
// round-trip on every single page load. Only ever trust them as a fast
// path: if either is missing for any reason (middleware didn't run for
// this request, Supabase wasn't configured, etc.), fall straight back to
// calling getUser() directly below — same result either way, just slower.
const USER_ID_HEADER = "x-auth-user-id";
const USER_EMAIL_HEADER = "x-auth-user-email";

// Reads the current session on every request — never cached/prerendered.
export async function getAuthUser(): Promise<AuthUser | null> {
  await connection();
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createClient();
    const requestHeaders = await headers();
    const verifiedId = requestHeaders.get(USER_ID_HEADER);
    const verifiedEmail = requestHeaders.get(USER_EMAIL_HEADER);

    const user = verifiedId
      ? { id: verifiedId, email: verifiedEmail ?? "" }
      : (await supabase.auth.getUser()).data.user;
    if (!user) return null;

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .single();

    if (error) {
      console.error("getAuthUser: failed to load profile, defaulting role to customer:", error.message);
    }

    return {
      id: user.id,
      email: user.email ?? "",
      fullName: profile?.full_name ?? null,
      role: (profile?.role as "customer" | "admin") ?? "customer",
    };
  } catch (err) {
    // A network hiccup reaching Supabase shouldn't crash the page — treat it
    // the same as "not logged in" (the proxy already redirected unauthenticated
    // visitors away from protected routes before this ever runs).
    console.error("getAuthUser: Supabase request failed:", err);
    return null;
  }
}
