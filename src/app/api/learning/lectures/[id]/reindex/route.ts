import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { isEmbeddingsConfigured, reindexContent } from "@/lib/embeddings";
import type { LectureRecording } from "@/lib/learning";

// Mirrors src/app/api/learning/notes/[id]/reindex/route.ts — editing a
// transcript segment is a direct client-side Supabase update
// (TranscriptSegments.tsx), same as a note's own save, so this gives it the
// same server-side reindex-after-the-fact step. Called fire-and-forget: an
// embedding failure here shouldn't block saving the edit itself, it just
// stays searchable-by-the-old-text until the next successful reindex.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isEmbeddingsConfigured()) {
    return NextResponse.json({ error: "Search isn't configured yet." }, { status: 503 });
  }

  const { id } = await params;
  const supabase = await createClient();
  const { data: lecture } = await supabase.from("lecture_recordings").select("*").eq("id", id).single<LectureRecording>();

  if (!lecture || lecture.customer_id !== user.id) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }
  if (!lecture.transcript) {
    return NextResponse.json({ error: "This recording has no transcript yet." }, { status: 409 });
  }

  try {
    await reindexContent({
      supabase,
      customerId: user.id,
      sourceType: "lecture",
      sourceId: lecture.id,
      sourceTitle: lecture.file_name,
      text: lecture.transcript,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not index this lecture.";
    console.error(`Reindexing lecture ${id} failed:`, message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
