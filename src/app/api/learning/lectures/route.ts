import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { isLectureIntelligenceConfigured, transcribeAudio } from "@/lib/lectureIntelligence";
import { isEmbeddingsConfigured, reindexContent } from "@/lib/embeddings";

const ALLOWED_MIME_TYPES = new Set(["audio/webm", "audio/mp4", "audio/mpeg", "audio/wav", "audio/ogg"]);
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

// Same shape as /api/learning/documents: one request, upload -> insert ->
// transcribe -> update. No service-role client (the bucket has its own
// user-scoped insert policy) and no credit-wallet involvement (free).
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isLectureIntelligenceConfigured()) {
    return NextResponse.json({ error: "Lecture transcription isn't configured yet." }, { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Record or choose an audio file first." }, { status: 400 });
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json({ error: "Only WEBM, MP4/M4A, MP3, WAV, or OGG audio is accepted." }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json({ error: "Recording is larger than 20MB — keep it shorter or use a compressed format." }, { status: 400 });
  }

  const courseIdRaw = formData.get("courseId");
  const courseId = typeof courseIdRaw === "string" && courseIdRaw ? courseIdRaw : null;

  const fileNameRaw = formData.get("fileName");
  const fileName = typeof fileNameRaw === "string" && fileNameRaw ? fileNameRaw : file.name || "recording";

  const supabase = await createClient();
  const bytes = Buffer.from(await file.arrayBuffer());
  const path = `${user.id}/${crypto.randomUUID()}-${fileName}`;

  const { error: uploadError } = await supabase.storage.from("lecture-recordings").upload(path, bytes, {
    contentType: file.type,
  });
  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: lecture, error: insertError } = await supabase
    .from("lecture_recordings")
    .insert({
      customer_id: user.id,
      course_id: courseId,
      file_name: fileName,
      storage_path: path,
      mime_type: file.type,
      status: "processing",
    })
    .select("id")
    .single();

  if (insertError || !lecture) {
    await supabase.storage.from("lecture-recordings").remove([path]);
    return NextResponse.json({ error: insertError?.message ?? "Could not save this recording." }, { status: 500 });
  }

  let transcript: string | null = null;
  try {
    transcript = await transcribeAudio(bytes, file.type);
    await supabase
      .from("lecture_recordings")
      .update({ status: "ready", transcript })
      .eq("id", lecture.id);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Transcription failed.";
    console.error(`Lecture transcription failed for ${lecture.id}:`, message);
    await supabase.from("lecture_recordings").update({ status: "failed", error: message }).eq("id", lecture.id);
  }

  if (transcript !== null && isEmbeddingsConfigured()) {
    try {
      await reindexContent({
        supabase,
        customerId: user.id,
        sourceType: "lecture",
        sourceId: lecture.id,
        sourceTitle: fileName,
        text: transcript,
      });
    } catch (err) {
      console.error(`Reindexing lecture ${lecture.id} failed:`, err instanceof Error ? err.message : err);
    }
  }

  return NextResponse.json({ id: lecture.id });
}
