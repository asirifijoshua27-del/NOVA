import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import DocumentUploadForm from "@/components/DocumentUploadForm";
import { DOCUMENT_STATUS_LABELS, type Course, type StudentDocument } from "@/lib/learning";

export const metadata: Metadata = { title: "My Documents" };
export const instant = false;

export default async function DocumentsPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: documents }, { data: courses }] = await Promise.all([
    supabase
      .from("student_documents")
      .select("*")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .returns<StudentDocument[]>(),
    supabase.from("courses").select("*").eq("customer_id", user.id).order("name", { ascending: true }).returns<Course[]>(),
  ]);

  return (
    <div>
      <h1 className="text-2xl font-bold">My Documents</h1>
      <p className="mt-2 text-sm text-white/60">
        Upload a scanned page, past paper, or photo of your notes — text is extracted
        automatically so you can read it and ask questions about it.
      </p>

      <div className="mt-6">
        <DocumentUploadForm courses={courses ?? []} />
      </div>

      <div className="mt-6 space-y-3">
        {(!documents || documents.length === 0) && (
          <p className="text-sm text-white/50">No documents yet — upload your first one above.</p>
        )}
        {documents?.map((d) => (
          <Link
            key={d.id}
            href={`/learning/documents/${d.id}`}
            className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 hover:border-brand-purple-400/40"
          >
            <div>
              <p className="font-semibold">{d.file_name}</p>
              <p className="mt-1 text-xs text-white/50">{new Date(d.created_at).toLocaleString()}</p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${DOCUMENT_STATUS_LABELS[d.status].color}`}>
              {DOCUMENT_STATUS_LABELS[d.status].label}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
