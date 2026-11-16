import { NextResponse, type NextRequest } from "next/server";
import { after } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { getTranscriptionProvider, isTranscriptionConfigured } from "@/lib/transcription";
import { isEmbeddingsConfigured, reindexContent } from "@/lib/embeddings";

// Vercel's documented Functions duration limit (every plan, including the
// free "Hobby" tier this app targets, per README.md) — gives the after()
// background transcription call below real headroom instead of the
// platform's old 10s default.
export const maxDuration = 300;

const ALLOWED_MIME_TYPES = new Set([
  "audio/webm", "audio/mp4", "audio/mpeg", "audio/wav", "audio/ogg",
  "video/webm", "video/mp4",
]);
const MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024; // mirrors the lecture-recordings bucket's own file_size_limit
const FREE_TIER_STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024; // Supabase's free-tier project-wide ceiling, shared across every bucket this app uses

// The client uploads the recording directly to Supabase Storage's resumable
// (TUS) endpoint first (src/lib/lectureUpload.ts) — this route never sees
// file bytes on the way in. It only registers the already-uploaded object
// and kicks off transcription in the background via after(), so the client
// gets an immediate response instead of waiting out the whole transcription
// call inline (the old one-shot design this replaces).
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isTranscriptionConfigured()) {
    return NextResponse.json({ error: "Lecture transcription isn't configured yet." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { storagePath, fileName, mimeType, fileSizeBytes, durationSeconds, courseId, lecturerName } =
    (body ?? {}) as Record<string, unknown>;

  if (typeof storagePath !== "string" || !storagePath.startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: "Invalid recording reference." }, { status: 400 });
  }
  if (typeof fileName !== "string" || !fileName) {
    return NextResponse.json({ error: "Missing file name." }, { status: 400 });
  }
  if (typeof mimeType !== "string" || !ALLOWED_MIME_TYPES.has(mimeType)) {
    return NextResponse.json({ error: "Unsupported audio/video format." }, { status: 400 });
  }
  const sizeBytes = typeof fileSizeBytes === "number" && Number.isFinite(fileSizeBytes) ? fileSizeBytes : null;
  if (sizeBytes !== null && sizeBytes > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json({ error: "Recording is larger than 500MB." }, { status: 400 });
  }

  const supabase = await createClient();

  // Defense-in-depth: the recorder's own UI already checks this before
  // starting the upload, but a direct API call could skip that, and the file
  // is already in storage by the time this route runs.
  const { data: usageBytes } = await supabase.rpc("storage_usage_bytes");
  if (typeof usageBytes === "number" && sizeBytes !== null && usageBytes + sizeBytes > FREE_TIER_STORAGE_LIMIT_BYTES) {
    await supabase.storage.from("lecture-recordings").remove([storagePath]);
    return NextResponse.json(
      {
        error: `This would exceed the shared 1GB storage limit (currently using ${Math.round(usageBytes / 1024 / 1024)}MB). Delete an old lecture, document, or file first.`,
      },
      { status: 413 },
    );
  }

  // Confirm the object actually exists where the client says it uploaded it
  // (a plain list check, not a download) before trusting it.
  const lastSlash = storagePath.lastIndexOf("/");
  const folder = storagePath.slice(0, lastSlash);
  const objectName = storagePath.slice(lastSlash + 1);
  const { data: listed } = await supabase.storage.from("lecture-recordings").list(folder, { search: objectName });
  if (!listed?.some((f) => f.name === objectName)) {
    return NextResponse.json({ error: "Upload did not complete — please try again." }, { status: 400 });
  }

  const courseIdValue = typeof courseId === "string" && courseId ? courseId : null;
  const lecturerNameValue = typeof lecturerName === "string" && lecturerName.trim() ? lecturerName.trim() : null;
  const durationValue =
    typeof durationSeconds === "number" && Number.isFinite(durationSeconds) ? Math.round(durationSeconds) : null;

  const { data: lecture, error: insertError } = await supabase
    .from("lecture_recordings")
    .insert({
      customer_id: user.id,
      course_id: courseIdValue,
      file_name: fileName,
      storage_path: storagePath,
      mime_type: mimeType,
      lecturer_name: lecturerNameValue,
      duration_seconds: durationValue,
      file_size_bytes: sizeBytes,
      status: "processing",
    })
    .select("id")
    .single();

  if (insertError || !lecture) {
    return NextResponse.json({ error: insertError?.message ?? "Could not save this recording." }, { status: 500 });
  }

  const { error: jobError } = await supabase
    .from("lecture_ai_jobs")
    .insert({ lecture_id: lecture.id, job_type: "transcribe", status: "pending" });
  if (jobError) {
    console.error(`Could not create transcription job for lecture ${lecture.id}:`, jobError.message);
  }

  // supabase was created from an already-resolved cookie store (see
  // src/lib/supabase/server.ts), not a live next/headers cookies() call
  // re-invoked on each use — safe to keep using via closure after the
  // response is sent, which Next's own after() docs confirm is allowed in
  // Route Handlers specifically (unlike Server Component pages/layouts).
  after(async () => {
    await supabase
      .from("lecture_ai_jobs")
      .update({ status: "processing" })
      .eq("lecture_id", lecture.id)
      .eq("job_type", "transcribe");

    try {
      const { data: downloaded, error: downloadError } = await supabase.storage
        .from("lecture-recordings")
        .download(storagePath);
      if (downloadError || !downloaded) {
        throw new Error(downloadError?.message ?? "Could not read the uploaded recording.");
      }

      const bytes = Buffer.from(await downloaded.arrayBuffer());
      const result = await getTranscriptionProvider().transcribe(bytes, mimeType);

      await supabase.from("lecture_recordings").update({ status: "ready", transcript: result.text }).eq("id", lecture.id);
      await supabase
        .from("lecture_ai_jobs")
        .update({ status: "completed" })
        .eq("lecture_id", lecture.id)
        .eq("job_type", "transcribe");

      if (result.text && isEmbeddingsConfigured()) {
        try {
          await reindexContent({
            supabase,
            customerId: user.id,
            sourceType: "lecture",
            sourceId: lecture.id,
            sourceTitle: fileName,
            text: result.text,
          });
        } catch (err) {
          console.error(`Reindexing lecture ${lecture.id} failed:`, err instanceof Error ? err.message : err);
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Transcription failed.";
      console.error(`Lecture transcription failed for ${lecture.id}:`, message);
      await supabase.from("lecture_recordings").update({ status: "failed", error: message }).eq("id", lecture.id);
      await supabase
        .from("lecture_ai_jobs")
        .update({ status: "failed", error: message })
        .eq("lecture_id", lecture.id)
        .eq("job_type", "transcribe");
    }
  });

  return NextResponse.json({ id: lecture.id });
}
