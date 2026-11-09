import "server-only";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./config";

// For trusted, server-only payment-confirmation code ONLY (Paystack
// initialize/verify/webhook handling in src/lib/paystack.ts). This client
// uses the Supabase *service role* key, which bypasses Row Level Security
// entirely — it must never be imported from a Client Component, never sent
// to the browser, and never used for anything a customer or admin action
// should go through normal RLS-checked writes for instead.

export function isServiceRoleConfigured(): boolean {
  return Boolean(supabaseUrl && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

let client: SupabaseClient | null = null;

export function createServiceClient() {
  if (!supabaseUrl || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Supabase service role is not configured. Set SUPABASE_SERVICE_ROLE_KEY.");
  }
  if (!client) {
    client = createSupabaseClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return client;
}
