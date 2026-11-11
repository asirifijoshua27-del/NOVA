import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { answerDocumentQuestion, isDocumentIntelligenceConfigured } from "@/lib/documentIntelligence";
import type { StudentDocument } from "@/lib/learning";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isDocumentIntelligenceConfigured()) {
    return NextResponse.json({ error: "Document intelligence isn't configured yet." }, { status: 503 });
  }

  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question) {
    return NextResponse.json({ error: "Type a question first." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("student_documents")
    .select("*")
    .eq("id", id)
    .single<StudentDocument>();

  // RLS already restricts the select above to the caller's own rows, but
  // check explicitly too — a null/undefined row and "not yours" look the
  // same here and both should be a 404, not a 500.
  if (!doc || doc.customer_id !== user.id) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }
  if (doc.status !== "ready" || !doc.extracted_text) {
    return NextResponse.json({ error: "This document isn't ready yet." }, { status: 409 });
  }

  try {
    const answer = await answerDocumentQuestion(doc.extracted_text, question);
    return NextResponse.json({ answer });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not answer that question.";
    console.error(`Document Q&A failed for ${id}:`, message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
