import { NextResponse, type NextRequest } from "next/server";
import { after } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { getTranscriptionProvider, isTranscriptionConfigured } from "@/lib/transcription";
import { persistTranscriptionResult, markTranscriptionFailed } from "@/lib/lectureTranscriptionResult";
import type { LectureRecording } from "@/lib/learning";

// Re-runs transcription against the lecture's existing storage_path — no new
// upload. Works whether the lecture is currently 'ready' (the student wants
// another attempt, optionally with a language hint) or 'failed' (this is
// also Phase 2a's own deferred "reprocess failed transcription" path,
// arriving here because it's the identical code either way — a future
// library-wide "reprocess" button calls this same route rather than a copy
// of it).
export const maxDuration = 300;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isTranscriptionConfigured()) {
    return NextResponse.json({ error: "Lecture transcription isn't configured yet." }, { status: 503 });
  }

  const { id } = await params;
  const supabase = await createClient();
  const { data: lecture } = await supabase.from("lecture_recordings").select("*").eq("id", id).single<LectureRecording>();
  if (!lecture || lecture.customer_id !== user.id) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  let languageHint: string | undefined;
  try {
    const body = (await request.json()) as { languageHint?: unknown };
    if (typeof body.languageHint === "string" && body.languageHint.trim()) {
      languageHint = body.languageHint.trim().slice(0, 100);
    }
  } catch {
    // no body / invalid JSON — languageHint stays undefined, a plain retry
  }

  await supabase.from("lecture_recordings").update({ status: "processing", error: null }).eq("id", lecture.id);

  const { data: existingJob } = await supabase
    .from("lecture_ai_jobs")
    .select("id")
    .eq("lecture_id", lecture.id)
    .eq("job_type", "transcribe")
    .maybeSingle();

  if (existingJob) {
    await supabase.from("lecture_ai_jobs").update({ status: "pending", error: null }).eq("id", existingJob.id);
  } else {
    await supabase.from("lecture_ai_jobs").insert({ lecture_id: lecture.id, job_type: "transcribe", status: "pending" });
  }

  after(async () => {
    await supabase
      .from("lecture_ai_jobs")
      .update({ status: "processing" })
      .eq("lecture_id", lecture.id)
      .eq("job_type", "transcribe");

    try {
      const { data: downloaded, error: downloadError } = await supabase.storage
        .from("lecture-recordings")
        .download(lecture.storage_path);
      if (downloadError || !downloaded) {
        throw new Error(downloadError?.message ?? "Could not read the stored recording.");
      }

      const bytes = Buffer.from(await downloaded.arrayBuffer());
      const result = await getTranscriptionProvider().transcribe(bytes, lecture.mime_type, languageHint);
      await persistTranscriptionResult({ supabase, lectureId: lecture.id, customerId: user.id, fileName: lecture.file_name, result });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Transcription failed.";
      console.error(`Lecture retranscription failed for ${lecture.id}:`, message);
      await markTranscriptionFailed(supabase, lecture.id, message);
    }
  });

  return NextResponse.json({ ok: true });
}
