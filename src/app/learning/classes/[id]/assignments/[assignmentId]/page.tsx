import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import GradingManager from "@/components/GradingManager";
import type { AssignmentSubmission, ClassAssignment, SchoolClass } from "@/lib/classroom";

export const metadata: Metadata = { title: "Grade assignment" };
export const instant = false;

export default async function GradeAssignmentPage({ params }: { params: Promise<{ id: string; assignmentId: string }> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id, assignmentId } = await params;
  const supabase = await createClient();

  const { data: schoolClass } = await supabase.from("classes").select("*").eq("id", id).maybeSingle<SchoolClass>();
  if (!schoolClass || schoolClass.teacher_id !== user.id) return notFound();

  const { data: assignment } = await supabase
    .from("class_assignments")
    .select("*")
    .eq("id", assignmentId)
    .eq("class_id", id)
    .maybeSingle<ClassAssignment>();
  if (!assignment) return notFound();

  const { data: enrollments } = await supabase
    .from("class_enrollments")
    .select("student_id, profiles(full_name)")
    .eq("class_id", id)
    .order("enrolled_at", { ascending: true });

  const { data: submissions } = await supabase
    .from("assignment_submissions")
    .select("*")
    .eq("assignment_id", assignmentId)
    .returns<AssignmentSubmission[]>();
  const submissionByStudent = new Map((submissions ?? []).map((s) => [s.student_id, s]));

  const roster = (enrollments ?? []).map((e) => ({
    studentId: e.student_id as string,
    studentName: (e.profiles as unknown as { full_name: string | null } | null)?.full_name ?? "Unnamed student",
    submission: submissionByStudent.get(e.student_id as string) ?? null,
  }));

  return (
    <div>
      <h1 className="text-2xl font-bold">{assignment.title}</h1>
      <p className="mt-1 text-sm text-white/60">{schoolClass.name}</p>
      {assignment.description && <p className="mt-2 text-sm text-white/60">{assignment.description}</p>}
      <GradingManager assignmentPoints={assignment.points} initialRoster={roster} />
    </div>
  );
}
