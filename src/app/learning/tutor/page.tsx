import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import TutorChat from "@/components/TutorChat";
import type { Course } from "@/lib/learning";
import type { ResearchProject } from "@/lib/research";

export const metadata: Metadata = { title: "AI Tutor" };
export const instant = false;

export default async function TutorPage({
  searchParams,
}: {
  searchParams: Promise<{ researchProjectId?: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { researchProjectId } = await searchParams;

  // A stale/bad link shouldn't break the whole Tutor page — fall back to
  // general chat silently rather than erroring.
  let researchContext: { title: string; assignmentQuestion: string | null } | null = null;
  if (researchProjectId) {
    const { data: project } = await supabase
      .from("research_projects")
      .select("*")
      .eq("id", researchProjectId)
      .single<ResearchProject>();
    if (project && project.customer_id === user.id) {
      researchContext = { title: project.title, assignmentQuestion: project.assignment_question };
    }
  }

  const { data: courses } = await supabase
    .from("courses")
    .select("*")
    .eq("customer_id", user.id)
    .order("name", { ascending: true })
    .returns<Course[]>();

  return (
    <div>
      <h1 className="text-2xl font-bold">AI Tutor</h1>
      <p className="mt-2 text-sm text-white/60">
        Ask questions, get concepts explained, and work through problems — optionally
        scoped to one of your courses. This tutor doesn&apos;t see your notes, documents,
        or lecture recordings; it reasons from general knowledge, the same way the
        site-wide chat assistant does.
      </p>

      <TutorChat courses={courses ?? []} researchContext={researchContext} />
    </div>
  );
}
