import type { Metadata } from "next";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import LearningChrome from "@/components/LearningChrome";
import LearningSidebar from "@/components/LearningSidebar";

export const metadata: Metadata = {
  title: { template: "%s — Learning Studio", default: "Learning Studio" },
};
export const instant = false;

function ChromeSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-6 w-40 rounded bg-white/10" />
      <div className="mt-3 h-8 w-64 rounded bg-white/10" />
      <div className="mt-6 flex gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-8 w-24 rounded-full bg-white/10" />
        ))}
      </div>
    </div>
  );
}

export default function LearningLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  return (
    <>
      {/* Desktop (>=lg) only — hidden below that via its own lg:flex. */}
      <LearningSidebar />

      {/* pb-24 clears the fixed bottom nav (LearningNav.tsx) on phones/
          tablet-portrait, where it's shown — lg:pb-10 drops back to the
          plain desktop padding once that bar is hidden (lg:hidden).
          data-learning-content is read by a plain CSS rule in globals.css
          that shifts this column clear of the sidebar at >=lg — no JS here. */}
      <div data-learning-content className="mx-auto max-w-5xl px-4 pt-10 pb-24 sm:px-6 lg:pb-10">
        <Suspense fallback={<ChromeSkeleton />}>
          <LearningChrome />
        </Suspense>

        <div className="mt-8">{children}</div>
      </div>
    </>
  );
}
