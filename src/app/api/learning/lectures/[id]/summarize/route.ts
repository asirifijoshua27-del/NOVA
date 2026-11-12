import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { generateAssistText, isAiConfigured } from "@/lib/ai";
import type { LectureRecording } from "@/lib/learning";

// Deliberately bypasses the generic /api/ai/assist endpoint — that one caps
// input at 1000 characters (fine for a short brief/description, far too
// short for a lecture transcript), so this calls generateAssistText
// directly instead.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isAiConfigured()) {
    return NextResponse.json({ error: "AI features are not configured yet." }, { status: 503 });
  }

  const { id } = await params;
  const supabase = await createClient();
  const { data: lecture } = await supabase
    .from("lecture_recordings")
    .select("*")
    .eq("id", id)
    .single<LectureRecording>();

  if (!lecture || lecture.customer_id !== user.id) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }
  if (lecture.status !== "ready" || !lecture.transcript) {
    return NextResponse.json({ error: "This recording isn't transcribed yet." }, { status: 409 });
  }

  try {
    const summary = await generateAssistText("lecture-summary", lecture.transcript);
    if (!summary) {
      return NextResponse.json({ error: "AI didn't return a summary. Please try again." }, { status: 502 });
    }
    await supabase.from("lecture_recordings").update({ summary }).eq("id", id);
    return NextResponse.json({ summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate a summary.";
    console.error(`Lecture summary failed for ${id}:`, message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
