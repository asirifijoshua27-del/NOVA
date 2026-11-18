import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import LectureRecorder from "@/components/LectureRecorder";
import LectureLibrary from "@/components/LectureLibrary";
import LearningPageLayout from "@/components/LearningPageLayout";
import type { Course, LectureRecording } from "@/lib/learning";

export const metadata: Metadata = { title: "My Lectures" };
export const instant = false;

// Independent from lectureUpload.ts's own FREE_TIER_STORAGE_LIMIT_BYTES
// constant on purpose — that module is "use client"-scoped, so a server
// component redefines the same literal rather than importing it (same
// pattern already used by src/app/api/learning/lectures/route.ts).
const FREE_TIER_STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;

export default async function LecturesPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: lectures }, { data: courses }, { data: usageBytes }] = await Promise.all([
    supabase
      .from("lecture_recordings")
      .select("*")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .returns<LectureRecording[]>(),
    supabase.from("courses").select("*").eq("customer_id", user.id).order("name", { ascending: true }).returns<Course[]>(),
    supabase.rpc("storage_usage_bytes"),
  ]);

  return (
    <LearningPageLayout
      title="My Lectures"
      description="Record a lecture right here, or upload an existing recording — a transcript is generated automatically, and you can ask for an AI summary afterward."
    >
      <LectureRecorder courses={courses ?? []} userId={user.id} />

      <LectureLibrary
        lectures={lectures ?? []}
        courses={courses ?? []}
        usageBytes={typeof usageBytes === "number" ? usageBytes : null}
        storageLimitBytes={FREE_TIER_STORAGE_LIMIT_BYTES}
      />
    </LearningPageLayout>
  );
}
