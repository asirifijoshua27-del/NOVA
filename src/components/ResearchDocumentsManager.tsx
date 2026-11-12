"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ResearchDocument } from "@/lib/research";

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export default function ResearchDocumentsManager({
  projectId,
  initialDocuments,
}: {
  projectId: string;
  initialDocuments: ResearchDocument[];
}) {
  const [documents, setDocuments] = useState(initialDocuments);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    if (!ALLOWED_TYPES.has(file.type)) {
      setError("Only PDF, DOCX, PPTX, TXT, PNG, JPEG, or WEBP files are accepted.");
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError("File is larger than 10MB.");
      return;
    }

    setUploading(true);
    setError("");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Your session expired — please log in again.");
      setUploading(false);
      return;
    }

    const path = `${user.id}/${crypto.randomUUID()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from("research-documents").upload(path, file);
    if (uploadError) {
      setError(uploadError.message);
      setUploading(false);
      return;
    }

    const { data, error: insertError } = await supabase
      .from("research_documents")
      .insert({ project_id: projectId, file_name: file.name, storage_path: path, mime_type: file.type })
      .select("*")
      .single<ResearchDocument>();

    if (insertError || !data) {
      await supabase.storage.from("research-documents").remove([path]);
      setError(insertError?.message ?? "Could not save this document.");
      setUploading(false);
      return;
    }

    setDocuments((prev) => [data, ...prev]);
    setUploading(false);
  }

  async function handleDelete(doc: ResearchDocument) {
    const supabase = createClient();
    await supabase.storage.from("research-documents").remove([doc.storage_path]);
    const { error: deleteError } = await supabase.from("research_documents").delete().eq("id", doc.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
  }

  return (
    <div className="mt-6">
      <h2 className="text-lg font-bold">Supporting materials</h2>
      <p className="mt-1 text-xs text-white/40">
        Stored for reference this phase — AI analysis of uploaded materials comes in a later
        stage of this studio.
      </p>

      <label className="mt-3 inline-block rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10">
        {uploading ? "Uploading…" : "+ Upload a file"}
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp,text/plain,.docx,.pptx"
          onChange={handleUpload}
          disabled={uploading}
          className="hidden"
        />
      </label>

      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}

      <div className="mt-3 space-y-2">
        {documents.length === 0 && <p className="text-sm text-white/50">No supporting materials uploaded yet.</p>}
        {documents.map((doc) => (
          <div key={doc.id} className="card-surface flex items-center justify-between gap-3 rounded-xl p-3 text-sm">
            <span>{doc.file_name}</span>
            <button
              type="button"
              onClick={() => handleDelete(doc)}
              aria-label={`Remove ${doc.file_name}`}
              className="text-xs font-semibold text-red-400 hover:underline"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
