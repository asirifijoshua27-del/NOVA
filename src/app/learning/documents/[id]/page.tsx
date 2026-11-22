import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import DocumentQA from "@/components/DocumentQA";
import QuizGenerator from "@/components/QuizGenerator";
import DocumentDeleteButton from "@/components/DocumentDeleteButton";
import { DOCUMENT_STATUS_LABELS, type StudentDocument } from "@/lib/learning";

export const metadata: Metadata = { title: "Document" };
export const instant = false;

export default async function DocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: doc } = await supabase.from("student_documents").select("*").eq("id", id).single<StudentDocument>();
  if (!doc || doc.customer_id !== user.id) return notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/learning/documents" className="text-sm text-brand-blue-400 hover:underline">← Your documents</Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">{doc.file_name}</h2>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${DOCUMENT_STATUS_LABELS[doc.status].color}`}>
          {DOCUMENT_STATUS_LABELS[doc.status].label}
        </span>
      </div>

      {doc.status === "processing" && (
        <p className="card-surface mt-6 rounded-2xl p-6 text-sm text-white/60">
          Still extracting text from this document — refresh in a few seconds.
        </p>
      )}

      {doc.status === "failed" && (
        <p className="card-surface mt-6 rounded-2xl p-6 text-sm text-red-300">
          Extraction failed: {doc.error ?? "Unknown error."}
        </p>
      )}

      {doc.status === "ready" && (
        <>
          <div className="card-surface mt-6 whitespace-pre-wrap rounded-2xl p-6 text-sm text-white/80">
            {doc.extracted_text}
          </div>
          <DocumentQA documentId={doc.id} />
          {doc.extracted_text && <QuizGenerator sourceText={doc.extracted_text} />}
        </>
      )}

      <div className="mt-8">
        <DocumentDeleteButton
          documentId={doc.id}
          storagePaths={[doc.storage_path, ...doc.additional_storage_paths]}
          fileName={doc.file_name}
        />
      </div>
    </div>
  );
}
