import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { generateFlashcards, isFlashcardGenerationConfigured } from "@/lib/flashcardGenerator";

const MAX_SOURCE_LENGTH = 20000;

// Generic on purpose, mirrors /api/learning/quiz/route.ts exactly — the
// caller already has the source text server-side, so this route doesn't
// need to know which table it came from. No persistence: flashcards are
// regenerated fresh on request, same as the quiz.
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isFlashcardGenerationConfigured()) {
    return NextResponse.json({ error: "Flashcard generation isn't configured yet." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const sourceText = typeof body.sourceText === "string" ? body.sourceText.trim() : "";
  if (!sourceText) {
    return NextResponse.json({ error: "There's no text to generate flashcards from." }, { status: 400 });
  }
  if (sourceText.length > MAX_SOURCE_LENGTH) {
    return NextResponse.json({ error: "This text is too long to generate flashcards from." }, { status: 400 });
  }

  try {
    const cards = await generateFlashcards(sourceText);
    return NextResponse.json({ cards });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate flashcards.";
    console.error("Flashcard generation failed:", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
