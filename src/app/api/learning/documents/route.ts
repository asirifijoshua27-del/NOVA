import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { extractDocumentText, isDocumentIntelligenceConfigured } from "@/lib/documentIntelligence";
import { isEmbeddingsConfigured, reindexContent } from "@/lib/embeddings";

const ALLOWED_MIME_TYPES = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp"]);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

// One request/response cycle: upload -> insert -> extract -> update. Unlike
// /api/generation/start, this never touches the credit wallet (nothing is
// billed) and never needs the service-role client (the student-documents
// bucket has its own insert/select policy for the owning user, same as
// order-files — see supabase/schema.sql).
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isDocumentIntelligenceConfigured()) {
    return NextResponse.json({ error: "Document intelligence isn't configured yet." }, { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a file to upload first." }, { status: 400 });
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json({ error: "Only PDF, PNG, JPEG, or WEBP files are accepted." }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json({ error: "File is larger than 10MB." }, { status: 400 });
  }

  const courseIdRaw = formData.get("courseId");
  const courseId = typeof courseIdRaw === "string" && courseIdRaw ? courseIdRaw : null;

  const supabase = await createClient();
  const bytes = Buffer.from(await file.arrayBuffer());
  const path = `${user.id}/${crypto.randomUUID()}-${file.name}`;

  const { error: uploadError } = await supabase.storage.from("student-documents").upload(path, bytes, {
    contentType: file.type,
  });
  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: doc, error: insertError } = await supabase
    .from("student_documents")
    .insert({
      customer_id: user.id,
      course_id: courseId,
      file_name: file.name,
      storage_path: path,
      mime_type: file.type,
      status: "processing",
    })
    .select("id")
    .single();

  if (insertError || !doc) {
    await supabase.storage.from("student-documents").remove([path]);
    return NextResponse.json({ error: insertError?.message ?? "Could not save this document." }, { status: 500 });
  }

  let extractedText: string | null = null;
  try {
    extractedText = await extractDocumentText(bytes, file.type);
    await supabase
      .from("student_documents")
      .update({ status: "ready", extracted_text: extractedText })
      .eq("id", doc.id);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Extraction failed.";
    console.error(`Document extraction failed for ${doc.id}:`, message);
    await supabase.from("student_documents").update({ status: "failed", error: message }).eq("id", doc.id);
  }

  // A reindex failure shouldn't undo a successful extraction — the document
  // is still ready and readable, just not yet searchable from the AI Tutor.
  if (extractedText !== null && isEmbeddingsConfigured()) {
    try {
      await reindexContent({
        supabase,
        customerId: user.id,
        sourceType: "document",
        sourceId: doc.id,
        sourceTitle: file.name,
        text: extractedText,
      });
    } catch (err) {
      console.error(`Reindexing document ${doc.id} failed:`, err instanceof Error ? err.message : err);
    }
  }

  return NextResponse.json({ id: doc.id });
}
