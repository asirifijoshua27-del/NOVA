import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { gradeShortAnswer, isShortAnswerGradingConfigured } from "@/lib/shortAnswerGrader";

const MAX_LENGTH = 20000;

// Generic, stateless: grades one answer against one source text/question/
// model answer, no persistence and no knowledge of where the question came
// from (the standalone ShortAnswerPractice component and the mock exam's
// per-question grade-answer route both call generateShortAnswerQuestions'
// output through here, or through this same gradeShortAnswer function).
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isShortAnswerGradingConfigured()) {
    return NextResponse.json({ error: "AI grading isn't configured yet." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const sourceText = typeof body.sourceText === "string" ? body.sourceText.trim() : "";
  const question = typeof body.question === "string" ? body.question.trim() : "";
  const modelAnswer = typeof body.modelAnswer === "string" ? body.modelAnswer.trim() : "";
  const studentAnswer = typeof body.studentAnswer === "string" ? body.studentAnswer.trim() : "";

  if (!sourceText || !question || !modelAnswer) {
    return NextResponse.json({ error: "Missing source text, question, or model answer." }, { status: 400 });
  }
  if (sourceText.length > MAX_LENGTH || studentAnswer.length > MAX_LENGTH) {
    return NextResponse.json({ error: "This text is too long to grade." }, { status: 400 });
  }

  try {
    const grade = await gradeShortAnswer(sourceText, question, modelAnswer, studentAnswer);
    return NextResponse.json(grade);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not grade this answer.";
    console.error("Short-answer grading failed:", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
