import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import type { LectureExamAttempt, LectureExamAttemptAnswer } from "@/lib/learning";

type SubmittedAnswer = {
  questionIndex: number;
  selectedIndex?: number;
  studentAnswer?: string;
  selfGradedCorrect?: boolean;
};

// Finalizes an exam attempt. Correctness for MCQ is always computed
// server-side against the stored correct_index — the client only supplies
// what the student picked/typed, never whether it was right. Short-answer
// questions already AI-graded (via grade-answer) keep their existing score
// unless the client also submits a self-grade override for that question
// (student changed their mind and chose "reveal" instead, or vice versa).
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

  const submitted: SubmittedAnswer[] = Array.isArray(body.answers) ? body.answers : [];
  const byIndex = new Map(submitted.map((a) => [a.questionIndex, a]));

  const { data: answers } = await supabase
    .from("lecture_exam_attempt_answers")
    .select("*")
    .eq("attempt_id", attemptId)
    .order("question_index", { ascending: true })
    .returns<LectureExamAttemptAnswer[]>();

  if (!answers) {
    return NextResponse.json({ error: "Could not load this exam's questions." }, { status: 500 });
  }

  let totalPoints = 0;
  for (const answer of answers) {
    const submittedAnswer = byIndex.get(answer.question_index);

    if (answer.question_type === "mcq") {
      const selectedIndex = submittedAnswer?.selectedIndex ?? null;
      const isCorrect = selectedIndex != null && selectedIndex === answer.correct_index;
      const pointsAwarded = isCorrect ? 1 : 0;
      totalPoints += pointsAwarded;
      await supabase
        .from("lecture_exam_attempt_answers")
        .update({ selected_index: selectedIndex, is_correct: isCorrect, points_awarded: pointsAwarded })
        .eq("id", answer.id);
      continue;
    }

    // short_answer: a self-grade submission takes priority if present;
    // otherwise keep whatever grade-answer already wrote (AI-graded), or
    // default to 0 if the student never attempted it at all.
    if (submittedAnswer?.selfGradedCorrect != null) {
      const pointsAwarded = submittedAnswer.selfGradedCorrect ? 1 : 0;
      totalPoints += pointsAwarded;
      await supabase
        .from("lecture_exam_attempt_answers")
        .update({
          student_answer: submittedAnswer.studentAnswer ?? answer.student_answer,
          grading_mode: "self",
          is_correct: submittedAnswer.selfGradedCorrect,
          points_awarded: pointsAwarded,
        })
        .eq("id", answer.id);
    } else {
      totalPoints += answer.points_awarded;
      if (submittedAnswer?.studentAnswer != null && answer.grading_mode !== "ai") {
        await supabase
          .from("lecture_exam_attempt_answers")
          .update({ student_answer: submittedAnswer.studentAnswer })
          .eq("id", answer.id);
      }
    }
  }

  const finishedAt = new Date();
  const durationSeconds = Math.round((finishedAt.getTime() - new Date(attempt.started_at).getTime()) / 1000);

  const { data: updatedAttempt } = await supabase
    .from("lecture_exam_attempts")
    .update({
      status: "completed",
      finished_at: finishedAt.toISOString(),
      duration_seconds: durationSeconds,
      score: totalPoints,
      max_score: answers.length,
    })
    .eq("id", attemptId)
    .select("*")
    .single();

  const { data: finalAnswers } = await supabase
    .from("lecture_exam_attempt_answers")
    .select("*")
    .eq("attempt_id", attemptId)
    .order("question_index", { ascending: true });

  return NextResponse.json({ attempt: updatedAttempt, answers: finalAnswers });
}
