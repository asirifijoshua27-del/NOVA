export default function SupabaseSetupNotice() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
      <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-1 text-xs font-medium text-amber-200">
        Setup required
      </span>
      <h1 className="mt-5 text-2xl font-extrabold sm:text-3xl">Database not connected yet</h1>
      <p className="mt-3 text-white/60">
        This page needs a free Supabase project. Create one at{" "}
        <a href="https://supabase.com" target="_blank" rel="noopener noreferrer" className="text-brand-blue-400 hover:underline">
          supabase.com
        </a>
        , run <code className="rounded bg-white/10 px-1.5 py-0.5 text-sm">supabase/schema.sql</code> in its SQL
        editor, then copy your Project URL and anon key into <code className="rounded bg-white/10 px-1.5 py-0.5 text-sm">.env.local</code> as
        described in the README.
      </p>
    </div>
  );
}
