import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import AssignmentsManager from "@/components/AssignmentsManager";
import StudentAssignments from "@/components/StudentAssignments";
import type { AssignmentSubmission, ClassAssignment, SchoolClass } from "@/lib/classroom";

export const metadata: Metadata = { title: "Assignments" };
export const instant = false;

export default async function ClassAssignmentsPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: schoolClass } = await supabase.from("classes").select("*").eq("id", id).maybeSingle<SchoolClass>();
  if (!schoolClass) return notFound();

  const isTeacher = schoolClass.teacher_id === user.id;
  let isEnrolled = false;
  if (!isTeacher) {
    const { data: enrollment } = await supabase
      .from("class_enrollments")
      .select("id")
      .eq("class_id", id)
      .eq("student_id", user.id)
      .maybeSingle();
    isEnrolled = Boolean(enrollment);
  }
  if (!isTeacher && !isEnrolled) return notFound();

  const { data: assignments } = await supabase
    .from("class_assignments")
    .select("*")
    .eq("class_id", id)
    .order("created_at", { ascending: false })
    .returns<ClassAssignment[]>();
  const allAssignments = assignments ?? [];
  const assignmentIds = allAssignments.map((a) => a.id);

  if (isTeacher) {
    const { data: enrolledRows } = await supabase.from("class_enrollments").select("id").eq("class_id", id);
    const enrolledCount = (enrolledRows ?? []).length;

    const submissionCounts: Record<string, number> = {};
    if (assignmentIds.length > 0) {
      const { data: submissionRows } = await supabase
        .from("assignment_submissions")
        .select("assignment_id")
        .in("assignment_id", assignmentIds);
      for (const row of submissionRows ?? []) {
        submissionCounts[row.assignment_id] = (submissionCounts[row.assignment_id] ?? 0) + 1;
      }
    }

    return (
      <div>
        <h1 className="text-2xl font-bold">{schoolClass.name} — Assignments</h1>
        <AssignmentsManager
          classId={id}
          initialAssignments={allAssignments}
          submissionCounts={submissionCounts}
          enrolledCount={enrolledCount}
        />
      </div>
    );
  }

  const initialSubmissions: Record<string, AssignmentSubmission> = {};
  if (assignmentIds.length > 0) {
    const { data: submissionRows } = await supabase
      .from("assignment_submissions")
      .select("*")
      .eq("student_id", user.id)
      .in("assignment_id", assignmentIds)
      .returns<AssignmentSubmission[]>();
    for (const row of submissionRows ?? []) {
      initialSubmissions[row.assignment_id] = row;
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">{schoolClass.name} — Assignments</h1>
      <StudentAssignments classId={id} assignments={allAssignments} initialSubmissions={initialSubmissions} />
    </div>
  );
}
