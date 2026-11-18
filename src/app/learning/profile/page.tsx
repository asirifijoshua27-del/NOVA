import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import StudentProfileForm from "@/components/StudentProfileForm";
import TeacherProfileToggle from "@/components/TeacherProfileToggle";
import LearningPageLayout from "@/components/LearningPageLayout";
import type { StudentProfile } from "@/lib/learning";

export const metadata: Metadata = { title: "Settings" };
export const instant = false;

export default async function LearningProfilePage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: profile }, { data: teacherProfile }] = await Promise.all([
    supabase.from("student_profiles").select("*").eq("customer_id", user.id).maybeSingle<StudentProfile>(),
    supabase.from("teacher_profiles").select("customer_id").eq("customer_id", user.id).maybeSingle(),
  ]);

  return (
    <div className="mx-auto max-w-xl">
      <LearningPageLayout title="Settings" description="Your learning profile — visible only to you.">
        <StudentProfileForm profile={profile} />
        <TeacherProfileToggle isTeacher={Boolean(teacherProfile)} />
      </LearningPageLayout>
    </div>
  );
}
