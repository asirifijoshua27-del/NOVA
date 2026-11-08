// Phase 2 (auth/database) is optional infrastructure: the marketing site must
// keep working with zero environment variables set, per the brief's "no paid
// infrastructure required to launch" rule. Pages that need Supabase check this
// first and show a clear setup message instead of crashing.

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}
