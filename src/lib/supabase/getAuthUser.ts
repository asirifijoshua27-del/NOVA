import { connection } from "next/server";
import { isSupabaseConfigured } from "./config";
import { createClient } from "./server";

export type AuthUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: "customer" | "admin";
};

// Reads the current session on every request — never cached/prerendered.
export async function getAuthUser(): Promise<AuthUser | null> {
  await connection();
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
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
