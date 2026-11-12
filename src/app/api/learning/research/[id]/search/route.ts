import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { isWebSearchConfigured, searchWeb } from "@/lib/webSearch";
import type { ResearchProject } from "@/lib/research";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isWebSearchConfigured()) {
    return NextResponse.json({ error: "Web search isn't configured yet." }, { status: 503 });
  }

  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const query = typeof body.query === "string" ? body.query.trim().slice(0, 200) : "";
  if (!query) {
    return NextResponse.json({ error: "Type something to search for first." }, { status: 400 });
  }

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

  try {
    const results = await searchWeb(query);
    return NextResponse.json({ results });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Search failed, try again.";
    console.error(`Research search failed for project ${id}:`, message);
    return NextResponse.json({ error: "Search failed, try again." }, { status: 502 });
  }
}
