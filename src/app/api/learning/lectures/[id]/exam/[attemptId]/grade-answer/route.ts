import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { gradeShortAnswer } from "@/lib/shortAnswerGrader";
import type { LectureExamAttempt, LectureExamAttemptAnswer, LectureRecording } from "@/lib/learning";

// Grades ONE short-answer question during the exam, for instant feedback —
// does not touch the attempt's status (that only happens on submit).
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; attemptId: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const { id, attemptId } = await params;
  const supabase = await createClient();

  const { data: attempt } = await supabase
    .from("lecture_exam_attempts")
    .select("*")
    .eq("id", attemptId)
    .single<LectureExamAttempt>();

  if (!attempt || attempt.customer_id !== user.id || attempt.lecture_id !== id) {
    return NextResponse.json({ error: "Exam attempt not found." }, { status: 404 });
  }
  if (attempt.status !== "in_progress") {
    return NextResponse.json({ error: "This exam has already been submitted." }, { status: 409 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const questionIndex = typeof body.questionIndex === "number" ? body.questionIndex : -1;
  const studentAnswer = typeof body.studentAnswer === "string" ? body.studentAnswer.trim() : "";

  const { data: answer } = await supabase
    .from("lecture_exam_attempt_answers")
    .select("*")
    .eq("attempt_id", attemptId)
    .eq("question_index", questionIndex)
    .single<LectureExamAttemptAnswer>();

  if (!answer || answer.question_type !== "short_answer" || !answer.model_answer) {
    return NextResponse.json({ error: "That question can't be AI-graded." }, { status: 400 });
  }

  const { data: lecture } = await supabase
    .from("lecture_recordings")
    .select("transcript")
    .eq("id", id)
    .single<Pick<LectureRecording, "transcript">>();

  if (!lecture?.transcript) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  try {
    const grade = await gradeShortAnswer(lecture.transcript, answer.question_text, answer.model_answer, studentAnswer);
    const pointsAwarded = grade.score / 100;

    await supabase
      .from("lecture_exam_attempt_answers")
      .update({
        student_answer: studentAnswer,
        grading_mode: "ai",
        ai_score: grade.score,
        ai_feedback: grade.feedback,
        points_awarded: pointsAwarded,
      })
      .eq("id", answer.id);

    return NextResponse.json(grade);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not grade this answer.";
    console.error(`Exam answer grading failed for attempt ${attemptId}:`, message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
