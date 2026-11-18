import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import CoursesManager from "@/components/CoursesManager";
import LearningPageLayout from "@/components/LearningPageLayout";
import type { Course, PersonalTask } from "@/lib/learning";

export const metadata: Metadata = { title: "My Courses" };
export const instant = false;

export default async function CoursesPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: courses }, { data: tasks }] = await Promise.all([
    supabase
      .from("courses")
      .select("*")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .returns<Course[]>(),
    supabase
      .from("personal_tasks")
      .select("course_id, status")
      .eq("customer_id", user.id)
      .not("course_id", "is", null)
      .returns<Pick<PersonalTask, "course_id" | "status">[]>(),
  ]);

  const progressByCourse: Record<string, { done: number; total: number }> = {};
  for (const t of tasks ?? []) {
    if (!t.course_id) continue;
    const entry = progressByCourse[t.course_id] ?? { done: 0, total: 0 };
    entry.total += 1;
    if (t.status === "done") entry.done += 1;
    progressByCourse[t.course_id] = entry;
  }

  return (
    <LearningPageLayout
      title="My Courses"
      description="Progress is based on assignments (tasks) linked to each course — add some from a course's page to start tracking it."
    >
      <CoursesManager initialCourses={courses ?? []} progressByCourse={progressByCourse} />
    </LearningPageLayout>
  );
}
