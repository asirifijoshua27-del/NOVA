import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { renderDraftToDocx } from "@/lib/researchExport";
import type { ResearchProject, ResearchSource } from "@/lib/research";
import type { StudentProfile } from "@/lib/learning";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

  const [{ data: sources }, { data: studentProfile }] = await Promise.all([
    supabase.from("research_sources").select("*").eq("project_id", id).order("created_at", { ascending: true }).returns<ResearchSource[]>(),
    supabase.from("student_profiles").select("institution_name").eq("customer_id", user.id).single<Pick<StudentProfile, "institution_name">>(),
  ]);

  try {
    const buffer = await renderDraftToDocx({
      project,
      authorName: user.fullName,
      institution: studentProfile?.institution_name ?? null,
      sources: sources ?? [],
    });
    const fileName = `${project.title.replace(/[^a-z0-9]+/gi, "-").slice(0, 60) || "research-draft"}.docx`;
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate the DOCX.";
    console.error(`Research DOCX export failed for project ${id}:`, message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
