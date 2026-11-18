import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { generateShortAnswerQuestions, isShortAnswerGenerationConfigured } from "@/lib/shortAnswerGenerator";

const MAX_SOURCE_LENGTH = 20000;

// Generic on purpose, mirrors /api/learning/quiz/route.ts exactly. No
// persistence: questions are regenerated fresh on request.
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isShortAnswerGenerationConfigured()) {
    return NextResponse.json({ error: "Short-answer generation isn't configured yet." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const sourceText = typeof body.sourceText === "string" ? body.sourceText.trim() : "";
  if (!sourceText) {
    return NextResponse.json({ error: "There's no text to generate questions from." }, { status: 400 });
  }
  if (sourceText.length > MAX_SOURCE_LENGTH) {
    return NextResponse.json({ error: "This text is too long to generate questions from." }, { status: 400 });
  }

  try {
    const questions = await generateShortAnswerQuestions(sourceText);
    return NextResponse.json({ questions });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate questions.";
    console.error("Short-answer generation failed:", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
