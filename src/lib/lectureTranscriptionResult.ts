import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TranscriptionResult } from "@/lib/transcription";
import { isEmbeddingsConfigured, reindexContent } from "@/lib/embeddings";

// Shared by both the initial-upload route and the retranscribe route
// (Phase 2b) — a retranscribe is "run the exact same persistence logic
// again, against the same lecture_id," not a different code path.

export async function persistTranscriptionResult({
  supabase,
  lectureId,
  customerId,
  fileName,
  result,
}: {
  supabase: SupabaseClient;
  lectureId: string;
  customerId: string;
  fileName: string;
  result: TranscriptionResult;
}): Promise<void> {
  // Delete-then-insert so a retranscribe cleanly replaces old segments
  // rather than appending alongside them.
  await supabase.from("lecture_transcript_segments").delete().eq("lecture_id", lectureId);

  if (result.segments.length > 0) {
    const rows = result.segments.map((segment, index) => ({
      lecture_id: lectureId,
      segment_index: index,
      start_seconds: segment.startSeconds,
      end_seconds: segment.endSeconds,
      text: segment.text,
      speaker: segment.speaker ?? null,
    }));
    const { error: segmentsError } = await supabase.from("lecture_transcript_segments").insert(rows);
    if (segmentsError) {
      console.error(`Could not save transcript segments for lecture ${lectureId}:`, segmentsError.message);
    }
  }

  await supabase
    .from("lecture_recordings")
    .update({
      status: "ready",
      transcript: result.text,
      language: result.language,
      transcript_warnings: result.warnings,
    })
    .eq("id", lectureId);

  await supabase
    .from("lecture_ai_jobs")
    .update({ status: "completed" })
    .eq("lecture_id", lectureId)
    .eq("job_type", "transcribe");

  if (result.text && isEmbeddingsConfigured()) {
    try {
      await reindexContent({
        supabase,
        customerId,
        sourceType: "lecture",
        sourceId: lectureId,
        sourceTitle: fileName,
        text: result.text,
      });
    } catch (err) {
      console.error(`Reindexing lecture ${lectureId} failed:`, err instanceof Error ? err.message : err);
    }
  }
}

export async function markTranscriptionFailed(supabase: SupabaseClient, lectureId: string, message: string): Promise<void> {
  await supabase.from("lecture_recordings").update({ status: "failed", error: message }).eq("id", lectureId);
  await supabase
    .from("lecture_ai_jobs")
    .update({ status: "failed", error: message })
    .eq("lecture_id", lectureId)
    .eq("job_type", "transcribe");
}
