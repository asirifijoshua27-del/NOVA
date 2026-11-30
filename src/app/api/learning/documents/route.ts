import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import {
  extractDocumentText,
  isDocumentIntelligenceConfigured,
  PPTX_MIME_TYPE,
  XLSX_MIME_TYPE,
} from "@/lib/documentIntelligence";
import { isEmbeddingsConfigured, reindexContent } from "@/lib/embeddings";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/heic",
  "image/heif",
  PPTX_MIME_TYPE,
  XLSX_MIME_TYPE,
]);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 10;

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

  const files = formData.getAll("file");
  if (files.length === 0 || !files.every((f): f is File => f instanceof File)) {
    return NextResponse.json({ error: "Choose a file to upload first." }, { status: 400 });
  }
  if (files.length > MAX_FILES) {
    return NextResponse.json({ error: `Choose at most ${MAX_FILES} files per document.` }, { status: 400 });
  }
  for (const f of files) {
    if (!ALLOWED_MIME_TYPES.has(f.type)) {
      return NextResponse.json(
        { error: "Only PDF, PNG, JPEG, WEBP, HEIC, HEIF, PowerPoint (.pptx), or Excel (.xlsx) files are accepted." },
        { status: 400 },
      );
    }
    if (f.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json({ error: "Each file must be 10MB or smaller." }, { status: 400 });
    }
  }

  const courseIdRaw = formData.get("courseId");
  const courseId = typeof courseIdRaw === "string" && courseIdRaw ? courseIdRaw : null;

  const supabase = await createClient();
  const buffers = await Promise.all(files.map(async (f) => Buffer.from(await f.arrayBuffer())));
  const paths = files.map((f) => `${user.id}/${crypto.randomUUID()}-${f.name}`);

  for (let i = 0; i < files.length; i++) {
    const { error: uploadError } = await supabase.storage.from("student-documents").upload(paths[i], buffers[i], {
      contentType: files[i].type,
    });
    if (uploadError) {
      await supabase.storage.from("student-documents").remove(paths.slice(0, i));
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }
  }

  const [firstFile] = files;
  const [firstPath, ...restPaths] = paths;

  const { data: doc, error: insertError } = await supabase
    .from("student_documents")
    .insert({
      customer_id: user.id,
      course_id: courseId,
      file_name: firstFile.name,
      storage_path: firstPath,
      additional_storage_paths: restPaths,
      mime_type: firstFile.type,
      status: "processing",
    })
    .select("id")
    .single();

  if (insertError || !doc) {
    await supabase.storage.from("student-documents").remove(paths);
    return NextResponse.json({ error: insertError?.message ?? "Could not save this document." }, { status: 500 });
  }

  let extractedText: string | null = null;
  try {
    const pageTexts = await Promise.all(buffers.map((b, i) => extractDocumentText(b, files[i].type)));
    extractedText = pageTexts.length > 1
      ? pageTexts.map((t, i) => `--- Page ${i + 1} ---\n${t}`).join("\n\n")
      : pageTexts[0];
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
        sourceTitle: firstFile.name,
        text: extractedText,
      });
    } catch (err) {
      console.error(`Reindexing document ${doc.id} failed:`, err instanceof Error ? err.message : err);
    }
  }

  return NextResponse.json({ id: doc.id });
}
