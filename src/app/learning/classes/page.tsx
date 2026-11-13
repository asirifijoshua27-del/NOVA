import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import ClassesManager from "@/components/ClassesManager";
import type { SchoolClass } from "@/lib/classroom";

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

  return (
    <div>
      <h1 className="text-2xl font-bold">Classes</h1>
      <p className="mt-2 text-sm text-white/60">
        Join a class with a code from your teacher, or — if you&apos;re a teacher — create
        one and share its code with your students.
      </p>
      <ClassesManager
        isTeacher={Boolean(teacherProfile)}
        initialTeacherClasses={teacherClasses ?? []}
        initialJoinedClasses={joinedClasses}
      />
    </div>
  );
}
