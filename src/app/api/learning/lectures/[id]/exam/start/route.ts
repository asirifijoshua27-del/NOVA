import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { buildExamQuestions } from "@/lib/examGenerator";
import type { LectureRecording } from "@/lib/learning";

const TIME_LIMIT_SECONDS = 900;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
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

  let questions;
  try {
    questions = await buildExamQuestions(lecture.transcript);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not build a mock exam.";
    return NextResponse.json({ error: message }, { status: 409 });
  }

  const { data: attempt, error: attemptError } = await supabase
    .from("lecture_exam_attempts")
    .insert({ lecture_id: lecture.id, customer_id: user.id, time_limit_seconds: TIME_LIMIT_SECONDS })
    .select("*")
    .single();

  if (attemptError || !attempt) {
    console.error(`Could not create exam attempt for lecture ${id}:`, attemptError?.message);
    return NextResponse.json({ error: "Could not start the exam. Please try again." }, { status: 500 });
  }

  const rows = questions.map((q, index) => ({
    attempt_id: attempt.id,
    question_index: index,
    question_type: q.questionType,
    question_text: q.questionText,
    options: q.questionType === "mcq" ? q.options : null,
    correct_index: q.questionType === "mcq" ? q.correctIndex : null,
    model_answer: q.questionType === "short_answer" ? q.modelAnswer : null,
  }));

  const { data: answers, error: answersError } = await supabase
    .from("lecture_exam_attempt_answers")
    .insert(rows)
    .select("*");

  if (answersError || !answers) {
    console.error(`Could not create exam questions for attempt ${attempt.id}:`, answersError?.message);
    await supabase.from("lecture_exam_attempts").delete().eq("id", attempt.id);
    return NextResponse.json({ error: "Could not start the exam. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ attempt, answers });
}
