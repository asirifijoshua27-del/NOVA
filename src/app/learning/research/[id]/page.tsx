import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import ResearchProjectForm from "@/components/ResearchProjectForm";
import ResearchDocumentsManager from "@/components/ResearchDocumentsManager";
import ResearchAssistant from "@/components/ResearchAssistant";
import ResearchDraftEditor from "@/components/ResearchDraftEditor";
import ResearchQualityCheck from "@/components/ResearchQualityCheck";
import ResearchProjectActions from "@/components/ResearchProjectActions";
import { isWebSearchConfigured } from "@/lib/webSearch";
import { isResearchWritingConfigured } from "@/lib/researchWriting";
import {
  RESEARCH_PROJECT_STATUS_COLORS,
  type ResearchDocument,
  type ResearchProject,
  type ResearchSource,
} from "@/lib/research";

export const metadata: Metadata = { title: "Research Project" };
export const instant = false;

export default async function ResearchProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: project } = await supabase.from("research_projects").select("*").eq("id", id).single<ResearchProject>();
  if (!project || project.customer_id !== user.id) return notFound();

  const { data: documents } = await supabase
    .from("research_documents")
    .select("*")
    .eq("project_id", id)
    .order("created_at", { ascending: false })
    .returns<ResearchDocument[]>();

  const { data: sources } = await supabase
    .from("research_sources")
    .select("*")
    .eq("project_id", id)
    .order("created_at", { ascending: false })
    .returns<ResearchSource[]>();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/learning/research" className="text-sm text-brand-blue-400 hover:underline">← Your research projects</Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">{project.title}</h2>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${RESEARCH_PROJECT_STATUS_COLORS[project.status]}`}>
          {project.status}
        </span>
      </div>

      <ResearchProjectForm project={project} />
      <ResearchDocumentsManager projectId={project.id} initialDocuments={documents ?? []} />
      <ResearchAssistant
        projectId={project.id}
        isConfigured={isWebSearchConfigured()}
        initialSources={sources ?? []}
      />
      <ResearchDraftEditor
        project={project}
        sources={sources ?? []}
        isConfigured={isResearchWritingConfigured()}
      />
      <ResearchQualityCheck projectId={project.id} hasDraft={Boolean(project.draft_content?.trim())} />

      <div className="mt-6">
        <Link
          href={`/learning/tutor?researchProjectId=${project.id}`}
          className="inline-block rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10"
        >
          Discuss this with your AI Tutor
        </Link>
      </div>

      <ResearchProjectActions project={project} />
    </div>
  );
}
