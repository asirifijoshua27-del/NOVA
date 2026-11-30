import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import DocumentUploadForm from "@/components/DocumentUploadForm";
import LearningPageLayout from "@/components/LearningPageLayout";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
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
    <LearningPageLayout
      title="My Documents"
      description="Upload a scanned page, past paper, photo of your notes, slide deck, or spreadsheet — text is extracted automatically so you can read it and ask questions about it."
    >
      <DocumentUploadForm courses={courses ?? []} />

      <div className="mt-6 space-y-3">
        {(!documents || documents.length === 0) && <EmptyState message="No documents yet — upload your first one above." />}
        {documents?.map((d) => (
          <Link key={d.id} href={`/learning/documents/${d.id}`} className="block">
            <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3 hover:border-brand-purple-400/40">
              <div>
                <p className="font-semibold">{d.file_name}</p>
                <p className="mt-1 text-xs text-white/50">{new Date(d.created_at).toLocaleString()}</p>
              </div>
              <StatusBadge label={DOCUMENT_STATUS_LABELS[d.status].label} colorClassName={DOCUMENT_STATUS_LABELS[d.status].color} />
            </Card>
          </Link>
        ))}
      </div>
    </LearningPageLayout>
  );
}
