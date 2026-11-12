import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { generateQuiz, isQuizGenerationConfigured } from "@/lib/quizGenerator";

const MAX_SOURCE_LENGTH = 20000;

// Generic on purpose — the caller (a note/document/lecture detail page)
// already has the source text server-side, so this route doesn't need to
// know which table it came from.
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isQuizGenerationConfigured()) {
    return NextResponse.json({ error: "Quiz generation isn't configured yet." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const sourceText = typeof body.sourceText === "string" ? body.sourceText.trim() : "";
  if (!sourceText) {
    return NextResponse.json({ error: "There's no text to generate a quiz from." }, { status: 400 });
  }
  if (sourceText.length > MAX_SOURCE_LENGTH) {
    return NextResponse.json({ error: "This text is too long to generate a quiz from." }, { status: 400 });
  }

  try {
    const questions = await generateQuiz(sourceText);
    return NextResponse.json({ questions });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate a quiz.";
    console.error("Quiz generation failed:", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
