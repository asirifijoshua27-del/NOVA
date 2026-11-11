import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import { TASK_PRIORITY_COLORS, type Course, type PersonalTask } from "@/lib/learning";

export const metadata: Metadata = { title: "Calendar" };
export const instant = false;

export default async function CalendarPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: tasks }, { data: courses }] = await Promise.all([
    supabase
      .from("personal_tasks")
      .select("*")
      .eq("customer_id", user.id)
      .eq("status", "open")
      .not("due_date", "is", null)
      .order("due_date", { ascending: true })
      .returns<PersonalTask[]>(),
    supabase.from("courses").select("*").eq("customer_id", user.id).returns<Course[]>(),
  ]);

  const courseName = (id: string | null) => courses?.find((c) => c.id === id)?.name;

  const byDate = new Map<string, PersonalTask[]>();
  for (const t of tasks ?? []) {
    const key = t.due_date!;
    byDate.set(key, [...(byDate.get(key) ?? []), t]);
  }
  const dates = [...byDate.keys()].sort();

  return (
    <div>
      <h1 className="text-2xl font-bold">Calendar</h1>
      <p className="mt-2 text-sm text-white/60">
        A simple agenda view of your open tasks and assignments with a due date — a full
        drag-and-drop calendar is planned for a later phase.
      </p>

      <div className="mt-6 space-y-4">
        {dates.length === 0 && (
          <p className="card-surface rounded-2xl p-6 text-sm text-white/50">
            Nothing due yet.{" "}
            <Link href="/learning/tasks" className="text-brand-blue-400 hover:underline">
              Add a task with a due date
            </Link>{" "}
            to see it here.
          </p>
        )}
        {dates.map((date) => (
          <div key={date} className="card-surface rounded-2xl p-5">
            <p className="text-sm font-semibold text-brand-blue-300">
              {new Date(date).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
            </p>
            <div className="mt-3 space-y-2">
              {byDate.get(date)!.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">{t.title}</p>
                    {courseName(t.course_id) && <p className="text-xs text-white/40">{courseName(t.course_id)}</p>}
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TASK_PRIORITY_COLORS[t.priority]}`}>
                    {t.priority}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
