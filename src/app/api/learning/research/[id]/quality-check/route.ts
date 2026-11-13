import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import {
  checkCitationMarkers,
  checkDraftSemantics,
  checkWordCount,
  isQualityCheckAiConfigured,
  type QualityIssue,
} from "@/lib/researchQualityCheck";
import type { ResearchProject, ResearchSource } from "@/lib/research";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("research_projects")
    .select("*")
    .eq("id", id)
    .single<ResearchProject>();

  if (!project || project.customer_id !== user.id) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const draft = project.draft_content ?? "";
  if (!draft.trim()) {
    return NextResponse.json({ error: "Write or generate a draft first." }, { status: 409 });
  }

  const { data: sources } = await supabase
    .from("research_sources")
    .select("*")
    .eq("project_id", id)
    .order("created_at", { ascending: true })
    .returns<ResearchSource[]>();

  const issues: QualityIssue[] = [
    ...checkCitationMarkers(draft, sources?.length ?? 0),
    ...checkWordCount(draft, project.required_word_count),
  ];

  if (isQualityCheckAiConfigured()) {
    try {
      issues.push(...(await checkDraftSemantics(draft, sources ?? [])));
    } catch (err) {
      console.error(`Research quality semantic check failed for project ${id}:`, err);
      // The deterministic checks above still succeeded — return those rather
      // than fail the whole request over the AI portion.
    }
  }

  return NextResponse.json({ issues });
}
