import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { renderLecturePdf } from "@/lib/lecturePdfExport";
import type { LectureExamAttempt, LectureRecording, LectureTranscriptSegment } from "@/lib/learning";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: lecture } = await supabase.from("lecture_recordings").select("*").eq("id", id).single<LectureRecording>();
  if (!lecture || lecture.customer_id !== user.id) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }
  if (lecture.status !== "ready") {
    return NextResponse.json({ error: "This recording isn't transcribed yet." }, { status: 409 });
  }

  const [{ data: segments }, { data: examAttempts }] = await Promise.all([
    supabase
      .from("lecture_transcript_segments")
      .select("*")
      .eq("lecture_id", id)
      .order("segment_index", { ascending: true })
      .returns<LectureTranscriptSegment[]>(),
    supabase
      .from("lecture_exam_attempts")
      .select("*")
      .eq("lecture_id", id)
      .eq("status", "completed")
      .order("finished_at", { ascending: false })
      .returns<LectureExamAttempt[]>(),
  ]);

  try {
    const buffer = await renderLecturePdf({
      lecture,
      segments: segments ?? [],
      examAttempts: examAttempts ?? [],
    });
    const fileName = `${lecture.file_name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9]+/gi, "-").slice(0, 60) || "lecture"}.pdf`;
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate the PDF.";
    console.error(`Lecture PDF export failed for lecture ${id}:`, message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
