import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import type { LectureExamAttempt, LectureExamAttemptAnswer } from "@/lib/learning";

// Returns the student's own in-progress attempt for this lecture, if any, so
// the exam page can resume it after a refresh instead of silently starting a
// second attempt and orphaning the first.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: attempt } = await supabase
    .from("lecture_exam_attempts")
    .select("*")
    .eq("lecture_id", id)
    .eq("customer_id", user.id)
    .eq("status", "in_progress")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<LectureExamAttempt>();

  if (!attempt) {
    return NextResponse.json({ attempt: null, answers: [] });
  }

  const { data: answers } = await supabase
    .from("lecture_exam_attempt_answers")
    .select("*")
    .eq("attempt_id", attempt.id)
    .order("question_index", { ascending: true })
    .returns<LectureExamAttemptAnswer[]>();

  return NextResponse.json({ attempt, answers: answers ?? [] });
}
