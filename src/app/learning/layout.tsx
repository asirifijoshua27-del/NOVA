import type { Metadata } from "next";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import LearningChrome from "@/components/LearningChrome";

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
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Suspense fallback={<ChromeSkeleton />}>
        <LearningChrome />
      </Suspense>

      <div className="mt-8">{children}</div>
    </div>
  );
}
