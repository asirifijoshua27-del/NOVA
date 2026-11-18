import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import ClassesManager from "@/components/ClassesManager";
import LearningPageLayout from "@/components/LearningPageLayout";
import type { SchoolClass } from "@/lib/classroom";
import type { Institution, InstitutionMembership } from "@/lib/institution";

export const metadata: Metadata = { title: "Classes" };
export const instant = false;

export default async function ClassesPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: teacherProfile }, { data: teacherClasses }, { data: enrollments }] = await Promise.all([
    supabase.from("teacher_profiles").select("customer_id").eq("customer_id", user.id).maybeSingle(),
    supabase.from("classes").select("*").eq("teacher_id", user.id).order("created_at", { ascending: false }).returns<SchoolClass[]>(),
    supabase
      .from("class_enrollments")
      .select("classes(*)")
      .eq("student_id", user.id)
      .order("enrolled_at", { ascending: false }),
  ]);

  const joinedClasses = (enrollments ?? [])
    .map((row) => row.classes as unknown as SchoolClass | null)
    .filter((c): c is SchoolClass => c !== null);

  const { data: membership } = await supabase
    .from("institution_memberships")
    .select("institution_id")
    .eq("customer_id", user.id)
    .maybeSingle<InstitutionMembership>();

  let institution: { id: string; name: string } | null = null;
  if (membership) {
    const { data: institutionRow } = await supabase
      .from("institutions")
      .select("id, name")
      .eq("id", membership.institution_id)
      .maybeSingle<Institution>();
    institution = institutionRow;
  }

  return (
    <LearningPageLayout
      title="Classes"
      description="Join a class with a code from your teacher, or — if you're a teacher — create one and share its code with your students."
    >
      <ClassesManager
        isTeacher={Boolean(teacherProfile)}
        initialTeacherClasses={teacherClasses ?? []}
        initialJoinedClasses={joinedClasses}
        institution={institution}
      />
    </LearningPageLayout>
  );
}
