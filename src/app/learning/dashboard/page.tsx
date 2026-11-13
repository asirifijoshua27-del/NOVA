import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import QuickActions from "@/components/QuickActions";
import { computeStreak, recentDates } from "@/lib/habits";
import { DOCUMENT_STATUS_LABELS, TASK_PRIORITY_COLORS, type BudgetTransaction, type Course, type HabitLog, type LectureRecording, type PersonalGoal, type PersonalHabit, type PersonalTask, type StudentDocument, type StudentNote } from "@/lib/learning";
import type { ResearchProject } from "@/lib/research";
import type { SchoolClass } from "@/lib/classroom";

const CURRENCY = "GH₵";

function firstOfMonthIso() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
}

export const metadata: Metadata = { title: "Overview" };
export const instant = false;

type ActivityItem = {
  type: "course" | "note" | "task_done" | "document" | "lecture";
  label: string;
  at: string;
  href: string;
};

export default async function LearningDashboardPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [
    { data: courses },
    { data: notes },
    { data: tasks },
    { data: documents },
    { data: lectures },
    { data: goals },
    { data: researchResult },
    { data: habits },
    { data: monthTransactions },
    { data: teacherProfile },
    { data: teacherClasses },
    { data: enrollments },
  ] = await Promise.all([
    supabase.from("courses").select("*").eq("customer_id", user.id).order("created_at", { ascending: false }).returns<Course[]>(),
    supabase.from("student_notes").select("*").eq("customer_id", user.id).order("updated_at", { ascending: false }).limit(5).returns<StudentNote[]>(),
    supabase.from("personal_tasks").select("*").eq("customer_id", user.id).returns<PersonalTask[]>(),
    supabase.from("student_documents").select("*").eq("customer_id", user.id).order("created_at", { ascending: false }).limit(5).returns<StudentDocument[]>(),
    supabase.from("lecture_recordings").select("*").eq("customer_id", user.id).order("created_at", { ascending: false }).limit(5).returns<LectureRecording[]>(),
    supabase.from("personal_goals").select("*").eq("customer_id", user.id).order("target_date", { ascending: true, nullsFirst: false }).returns<PersonalGoal[]>(),
    supabase.from("research_projects").select("*").eq("customer_id", user.id).order("updated_at", { ascending: false }).returns<ResearchProject[]>(),
    supabase.from("personal_habits").select("*").eq("customer_id", user.id).eq("status", "active").order("created_at", { ascending: false }).returns<PersonalHabit[]>(),
    supabase.from("budget_transactions").select("*").eq("customer_id", user.id).gte("occurred_on", firstOfMonthIso()).returns<BudgetTransaction[]>(),
    supabase.from("teacher_profiles").select("customer_id").eq("customer_id", user.id).maybeSingle(),
    supabase.from("classes").select("*").eq("teacher_id", user.id).returns<SchoolClass[]>(),
    supabase.from("class_enrollments").select("id").eq("student_id", user.id),
  ]);

  const allCourses = courses ?? [];
  const allNotes = notes ?? [];
  const allTasks = tasks ?? [];
  const allDocuments = documents ?? [];
  const allLectures = lectures ?? [];
  const activeGoals = (goals ?? []).filter((g) => g.status === "active");
  const researchProjects = researchResult ?? [];
  const activeHabits = habits ?? [];
  const isTeacher = Boolean(teacherProfile);
  const taughtClasses = teacherClasses ?? [];
  const joinedClassCount = (enrollments ?? []).length;

  const habitIds = activeHabits.map((h) => h.id);
  const { data: habitLogs } =
    habitIds.length > 0
      ? await supabase
          .from("habit_logs")
          .select("*")
          .in("habit_id", habitIds)
          .gte("log_date", recentDates(14)[0])
          .returns<HabitLog[]>()
      : { data: [] as HabitLog[] };
  const logDatesFor = (habitId: string) => (habitLogs ?? []).filter((l) => l.habit_id === habitId).map((l) => l.log_date);

  const monthIncome = (monthTransactions ?? []).filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
  const monthExpense = (monthTransactions ?? []).filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
  const monthNet = monthIncome - monthExpense;

  const courseName = (id: string | null) => allCourses.find((c) => c.id === id)?.name;

  const progressByCourse: Record<string, { done: number; total: number }> = {};
  for (const t of allTasks) {
    if (!t.course_id) continue;
    const entry = progressByCourse[t.course_id] ?? { done: 0, total: 0 };
    entry.total += 1;
    if (t.status === "done") entry.done += 1;
    progressByCourse[t.course_id] = entry;
  }

  const openTasks = allTasks.filter((t) => t.status === "open");
  const doneTasks = allTasks.filter((t) => t.status === "done");
  const completionRate = allTasks.length > 0 ? Math.round((doneTasks.length / allTasks.length) * 100) : null;

  const upcoming = openTasks
    .filter((t) => t.due_date)
    .sort((a, b) => (a.due_date! < b.due_date! ? -1 : 1))
    .slice(0, 5);

  const assignments = openTasks
    .filter((t) => t.course_id)
    .sort((a, b) => {
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return a.due_date < b.due_date ? -1 : 1;
    })
    .slice(0, 5);

  const activity: ActivityItem[] = [
    ...allCourses.map((c): ActivityItem => ({ type: "course", label: `Added course "${c.name}"`, at: c.created_at, href: `/learning/courses/${c.id}` })),
    ...allNotes.map((n): ActivityItem => ({ type: "note", label: `Updated note "${n.title}"`, at: n.updated_at, href: `/learning/notes/${n.id}` })),
    ...doneTasks.map((t): ActivityItem => ({ type: "task_done", label: `Completed "${t.title}"`, at: t.updated_at, href: "/learning/tasks" })),
    ...allDocuments.map((d): ActivityItem => ({ type: "document", label: `Uploaded "${d.file_name}"`, at: d.created_at, href: `/learning/documents/${d.id}` })),
    ...allLectures.map((l): ActivityItem => ({ type: "lecture", label: `Recorded "${l.file_name}"`, at: l.created_at, href: `/learning/lectures/${l.id}` })),
  ]
    .sort((a, b) => (a.at > b.at ? -1 : 1))
    .slice(0, 5);

  return (
    <div>
      {/* Quick actions */}
      <section>
        <h2 className="text-lg font-bold">Quick actions</h2>
        <div className="mt-3">
          <QuickActions />
        </div>
      </section>

      {/* My Learning: stats */}
      <section className="mt-10">
        <h2 className="text-lg font-bold">My Learning</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Courses" value={allCourses.length} />
          <StatCard label="Notes" value={allNotes.length >= 5 ? "5+" : allNotes.length} />
          <StatCard label="Open tasks" value={openTasks.length} />
          <StatCard label="Completion rate" value={completionRate === null ? "—" : `${completionRate}%`} />
        </div>
      </section>

      {/* My Courses */}
      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">My Courses</h2>
          <Link href="/learning/courses" className="text-sm text-brand-blue-400 hover:underline">Manage courses →</Link>
        </div>
        {allCourses.length === 0 ? (
          <p className="mt-3 text-sm text-white/50">No courses yet — add your first one to start tracking progress.</p>
        ) : (
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {allCourses.slice(0, 6).map((c) => {
              const progress = progressByCourse[c.id];
              const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : null;
              return (
                <Link key={c.id} href={`/learning/courses/${c.id}`} className="card-surface block rounded-2xl p-4 hover:border-brand-purple-400/40">
                  <p className="font-semibold">{c.name} {c.code && <span className="text-white/40">({c.code})</span>}</p>
                  {pct === null ? (
                    <p className="mt-2 text-xs text-white/40">No assignments yet</p>
                  ) : (
                    <>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-white/50">{pct}% complete</p>
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {/* Recent activity */}
        <section>
          <h2 className="text-lg font-bold">Recent learning activity</h2>
          {activity.length === 0 ? (
            <p className="mt-3 text-sm text-white/50">Nothing yet — create a course, note or task to get started.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {activity.map((a, i) => (
                <Link key={i} href={a.href} className="card-surface flex items-center justify-between gap-3 rounded-xl p-3 text-sm hover:border-brand-purple-400/40">
                  <span>{a.label}</span>
                  <span className="shrink-0 text-xs text-white/40">{new Date(a.at).toLocaleDateString()}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Academic calendar preview */}
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Academic calendar</h2>
            <Link href="/learning/calendar" className="text-sm text-brand-blue-400 hover:underline">Full calendar →</Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="mt-3 text-sm text-white/50">No upcoming due dates.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {upcoming.map((t) => (
                <div key={t.id} className="card-surface flex items-center justify-between gap-3 rounded-xl p-3 text-sm">
                  <span>{t.title}</span>
                  <span className="shrink-0 text-xs text-white/40">{new Date(t.due_date!).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {/* Upcoming assignments */}
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Upcoming assignments</h2>
            <Link href="/learning/tasks" className="text-sm text-brand-blue-400 hover:underline">All assignments →</Link>
          </div>
          {assignments.length === 0 ? (
            <p className="mt-3 text-sm text-white/50">No course-linked assignments yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {assignments.map((t) => (
                <div key={t.id} className="card-surface flex flex-wrap items-center justify-between gap-2 rounded-xl p-3 text-sm">
                  <div>
                    <p>{t.title}</p>
                    <p className="text-xs text-white/40">{courseName(t.course_id)}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TASK_PRIORITY_COLORS[t.priority]}`}>{t.priority}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent notes + documents */}
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Recent notes &amp; documents</h2>
            <Link href="/learning/notes" className="text-sm text-brand-blue-400 hover:underline">All notes →</Link>
          </div>
          {allNotes.length === 0 ? (
            <p className="mt-3 text-sm text-white/50">No notes yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {allNotes.map((n) => (
                <Link key={n.id} href={`/learning/notes/${n.id}`} className="card-surface block rounded-xl p-3 text-sm hover:border-brand-purple-400/40">
                  {n.title}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white/60">Documents</h3>
            <Link href="/learning/documents" className="text-xs text-brand-blue-400 hover:underline">All documents →</Link>
          </div>
          {allDocuments.length === 0 ? (
            <p className="mt-2 text-sm text-white/50">No documents yet.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {allDocuments.map((d) => (
                <Link key={d.id} href={`/learning/documents/${d.id}`} className="card-surface flex items-center justify-between gap-2 rounded-xl p-3 text-sm hover:border-brand-purple-400/40">
                  <span>{d.file_name}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${DOCUMENT_STATUS_LABELS[d.status].color}`}>
                    {DOCUMENT_STATUS_LABELS[d.status].label}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Study goals */}
      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Study goals</h2>
          <Link href="/learning/goals" className="text-sm text-brand-blue-400 hover:underline">
            {activeGoals.length} active →
          </Link>
        </div>
        {activeGoals.length === 0 ? (
          <p className="mt-3 text-sm text-white/50">No active goals — set one to track longer-term progress.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {activeGoals.slice(0, 3).map((g) => (
              <Link key={g.id} href="/learning/goals" className="card-surface flex items-center justify-between gap-3 rounded-xl p-3 text-sm hover:border-brand-purple-400/40">
                <span>{g.title}</span>
                <span className="shrink-0 text-xs text-white/40">
                  {g.target_date ? new Date(g.target_date).toLocaleDateString() : "No target date"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Habits */}
      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Habits</h2>
          <Link href="/learning/habits" className="text-sm text-brand-blue-400 hover:underline">
            {activeHabits.length} active →
          </Link>
        </div>
        {activeHabits.length === 0 ? (
          <p className="mt-3 text-sm text-white/50">No habits yet — add one to start building a streak.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {activeHabits.slice(0, 3).map((h) => {
              const streak = computeStreak(logDatesFor(h.id));
              return (
                <Link key={h.id} href="/learning/habits" className="card-surface flex items-center justify-between gap-3 rounded-xl p-3 text-sm hover:border-brand-purple-400/40">
                  <span>{h.title}</span>
                  <span className="shrink-0 text-xs text-white/40">{streak > 0 ? `${streak}-day streak` : "No current streak"}</span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Budget */}
      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Budget</h2>
          <Link href="/learning/budget" className="text-sm text-brand-blue-400 hover:underline">
            Manage →
          </Link>
        </div>
        <div className="mt-3 card-surface flex items-center justify-between gap-3 rounded-xl p-4 text-sm">
          <span className="text-white/60">This month&apos;s net</span>
          <span className={`font-semibold ${monthNet >= 0 ? "text-green-300" : "text-red-300"}`}>
            {CURRENCY}
            {monthNet.toFixed(2)}
          </span>
        </div>
      </section>

      {/* Classes */}
      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Classes</h2>
          <Link href="/learning/classes" className="text-sm text-brand-blue-400 hover:underline">
            Manage →
          </Link>
        </div>
        <div className="mt-3 card-surface rounded-xl p-4 text-sm text-white/60">
          {joinedClassCount} class{joinedClassCount === 1 ? "" : "es"} joined
          {isTeacher && ` · ${taughtClasses.length} class${taughtClasses.length === 1 ? "" : "es"} taught`}
        </div>
      </section>

      {/* AI Research & PDF Studio */}
      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">AI Research &amp; PDF Studio</h2>
          <Link href="/learning/research" className="text-sm text-brand-blue-400 hover:underline">
            {researchProjects.length} project{researchProjects.length === 1 ? "" : "s"} →
          </Link>
        </div>
        {researchProjects.length === 0 ? (
          <p className="mt-3 text-sm text-white/50">
            No research projects yet —{" "}
            <Link href="/learning/research/new" className="text-brand-blue-400 hover:underline">start one</Link> to
            move from an assignment question to a finished document.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {researchProjects.slice(0, 3).map((p) => (
              <Link key={p.id} href={`/learning/research/${p.id}`} className="card-surface flex items-center justify-between gap-3 rounded-xl p-3 text-sm hover:border-brand-purple-400/40">
                <span>{p.title}</span>
                <span className="shrink-0 text-xs text-white/40">{p.status}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card-surface rounded-2xl p-4 text-center">
      <p className="text-2xl font-extrabold">{value}</p>
      <p className="mt-1 text-xs text-white/50">{label}</p>
    </div>
  );
}
