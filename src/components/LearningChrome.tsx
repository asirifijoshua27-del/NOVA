import Link from "next/link";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { signOut } from "@/lib/supabase/actions";
import LearningNav from "@/components/LearningNav";

export default async function LearningChrome() {
  // Session reads can't be part of the static shell, so this component is kept
  // behind its own <Suspense> boundary in layout.tsx rather than awaited at the
  // layout's top level — that would hold {children} behind the same request too.
  // (see Next.js docs: "Authentication with Cache Components")
  const user = await getAuthUser();
  if (!user) return null; // proxy.ts already redirects unauthenticated requests before this renders

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-blue-400">Nova Digital Studio</p>
          <h1 className="text-2xl font-extrabold">Learning Studio</h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/dashboard" className="text-white/60 hover:text-white">← Main dashboard</Link>
          <form action={signOut}>
            <button type="submit" className="rounded-full border border-white/20 px-4 py-2 font-semibold hover:bg-white/10">
              Log out
            </button>
          </form>
        </div>
      </div>

      <div className="mt-6">
        <LearningNav />
      </div>
    </>
  );
}
