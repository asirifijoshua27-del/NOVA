import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import LectureRecorder from "@/components/LectureRecorder";
import LearningPageLayout from "@/components/LearningPageLayout";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { DOCUMENT_STATUS_LABELS, type Course, type LectureRecording } from "@/lib/learning";

export const metadata: Metadata = { title: "My Lectures" };
export const instant = false;

export default async function LecturesPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: lectures }, { data: courses }] = await Promise.all([
    supabase
      .from("lecture_recordings")
      .select("*")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .returns<LectureRecording[]>(),
    supabase.from("courses").select("*").eq("customer_id", user.id).order("name", { ascending: true }).returns<Course[]>(),
  ]);

  return (
    <LearningPageLayout
      title="My Lectures"
      description="Record a lecture right here, or upload an existing recording — a transcript is generated automatically, and you can ask for an AI summary afterward."
    >
      <LectureRecorder courses={courses ?? []} userId={user.id} />

      <div className="mt-6 space-y-3">
        {(!lectures || lectures.length === 0) && <EmptyState message="No lectures yet — record or upload your first one above." />}
        {lectures?.map((l) => (
          <Link key={l.id} href={`/learning/lectures/${l.id}`} className="block">
            <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3 hover:border-brand-purple-400/40">
              <div>
                <p className="font-semibold">{l.file_name}</p>
                <p className="mt-1 text-xs text-white/50">
                  {new Date(l.created_at).toLocaleString()}
                  {l.lecturer_name && ` · ${l.lecturer_name}`}
                  {l.duration_seconds != null && ` · ${Math.floor(l.duration_seconds / 60)}:${String(l.duration_seconds % 60).padStart(2, "0")}`}
                </p>
              </div>
              <StatusBadge label={DOCUMENT_STATUS_LABELS[l.status].label} colorClassName={DOCUMENT_STATUS_LABELS[l.status].color} />
            </Card>
          </Link>
        ))}
      </div>
    </LearningPageLayout>
  );
}
