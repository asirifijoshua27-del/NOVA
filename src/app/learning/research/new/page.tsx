import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import ResearchProjectForm from "@/components/ResearchProjectForm";

export const metadata: Metadata = { title: "New Research Project" };
export const instant = false;

export default async function NewResearchProjectPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/learning/research" className="text-sm text-brand-blue-400 hover:underline">← Your research projects</Link>
      <h2 className="mt-4 text-2xl font-bold">New Research Project</h2>
      <p className="mt-2 text-sm text-white/60">
        Only a title or topic is required — fill in as much else as you have now and save
        as a draft to continue later.
      </p>
      <ResearchProjectForm />
    </div>
  );
}
