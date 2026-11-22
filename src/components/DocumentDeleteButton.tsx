"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function DocumentDeleteButton({
  documentId,
  storagePaths,
  fileName,
}: {
  documentId: string;
  storagePaths: string[];
  fileName: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");

  async function handleDelete() {
    if (!window.confirm(`Delete "${fileName}"? This can't be undone.`)) return;

    const supabase = createClient();
    const { error: storageError } = await supabase.storage.from("student-documents").remove(storagePaths);
    if (storageError) {
      setError(storageError.message);
      return;
    }
    const { error: deleteError } = await supabase.from("student_documents").delete().eq("id", documentId);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    await supabase.from("content_chunks").delete().eq("source_type", "document").eq("source_id", documentId);
    router.push("/learning/documents");
    router.refresh();
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleDelete}
        className="rounded-full border border-red-400/40 px-6 py-3 text-sm font-semibold text-red-300 hover:bg-red-400/10"
      >
        Delete document
      </button>
      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}
    </div>
  );
}
