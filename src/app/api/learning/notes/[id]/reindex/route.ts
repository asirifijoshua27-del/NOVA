import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { isEmbeddingsConfigured, reindexContent } from "@/lib/embeddings";
import type { StudentNote } from "@/lib/learning";

// Unlike documents/lectures (ingested server-side already), a note's save
// is a direct client-side Supabase update (NoteForm.tsx) — this route gives
// it the same server-side reindex step after the fact. Called fire-and-forget
// from the client; an embedding failure here shouldn't block saving the
// note, it just stays un-searchable until the next successful save.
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
  const { data: note } = await supabase.from("student_notes").select("*").eq("id", id).single<StudentNote>();

  if (!note || note.customer_id !== user.id) {
    return NextResponse.json({ error: "Note not found." }, { status: 404 });
  }

  try {
    await reindexContent({
      supabase,
      customerId: user.id,
      sourceType: "note",
      sourceId: note.id,
      sourceTitle: note.title,
      text: note.body,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not index this note.";
    console.error(`Reindexing note ${id} failed:`, message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
