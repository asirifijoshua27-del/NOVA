import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import TasksManager from "@/components/TasksManager";
import type { Course, PersonalTask } from "@/lib/learning";

export const metadata: Metadata = { title: "Assignments & Tasks" };
export const instant = false;

export default async function TasksPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: tasks }, { data: courses }] = await Promise.all([
    supabase
      .from("personal_tasks")
      .select("*")
      .eq("customer_id", user.id)
      .order("due_date", { ascending: true, nullsFirst: false })
      .returns<PersonalTask[]>(),
    supabase
      .from("courses")
      .select("*")
      .eq("customer_id", user.id)
      .order("name", { ascending: true })
      .returns<Course[]>(),
  ]);

  return (
    <div>
      <h1 className="text-2xl font-bold">Assignments &amp; Tasks</h1>
      <p className="mt-2 text-sm text-white/60">
        Link a task to a course to track it as an assignment on that course&apos;s progress bar —
        or leave it general for anything else you need to get done.
      </p>
      <TasksManager initialTasks={tasks ?? []} courses={courses ?? []} />
    </div>
  );
}
