import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { draftResearchText, isResearchWritingConfigured } from "@/lib/researchWriting";
import type { ResearchProject, ResearchSource } from "@/lib/research";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isResearchWritingConfigured()) {
    return NextResponse.json({ error: "AI writing isn't configured yet." }, { status: 503 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("research_projects")
    .select("*")
    .eq("id", id)
    .single<ResearchProject>();

  // RLS already restricts the select above to the caller's own rows, but
  // check explicitly too — a null/undefined row and "not yours" look the
  // same here and both should be a 404, not a 500.
  if (!project || project.customer_id !== user.id) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const { data: sources } = await supabase
    .from("research_sources")
    .select("*")
    .eq("project_id", id)
    .order("created_at", { ascending: true })
    .returns<ResearchSource[]>();

  try {
    const draft = await draftResearchText({ project, sources: sources ?? [] });
    if (!draft) {
      return NextResponse.json({ error: "AI didn't return a draft. Please try again." }, { status: 502 });
    }
    await supabase.from("research_projects").update({ draft_content: draft }).eq("id", id);
    return NextResponse.json({ draft });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate a draft.";
    console.error(`Research draft generation failed for project ${id}:`, message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
