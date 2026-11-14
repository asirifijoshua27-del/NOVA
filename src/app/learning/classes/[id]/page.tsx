import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import RosterManager from "@/components/RosterManager";
import type { SchoolClass } from "@/lib/classroom";

export const metadata: Metadata = { title: "Class roster" };
export const instant = false;

export default async function ClassRosterPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: schoolClass } = await supabase.from("classes").select("*").eq("id", id).maybeSingle<SchoolClass>();
  if (!schoolClass || schoolClass.teacher_id !== user.id) return notFound();

  const { data: enrollments } = await supabase
    .from("class_enrollments")
    .select("id, student_id, enrolled_at, profiles(full_name)")
    .eq("class_id", id)
    .order("enrolled_at", { ascending: true });

  const roster = (enrollments ?? []).map((e) => ({
    enrollmentId: e.id as string,
    studentId: e.student_id as string,
    studentName: (e.profiles as unknown as { full_name: string | null } | null)?.full_name ?? "Unnamed student",
    enrolledAt: e.enrolled_at as string,
  }));

  return (
    <div>
      <h1 className="text-2xl font-bold">{schoolClass.name}</h1>
      {schoolClass.description && <p className="mt-2 text-sm text-white/60">{schoolClass.description}</p>}
      <p className="mt-3 text-sm text-white/50">
        Join code:{" "}
        <span className="rounded-full border border-white/20 px-3 py-1 font-mono tracking-wider text-white/80">
          {schoolClass.join_code}
        </span>
      </p>
      <Link href={`/learning/classes/${schoolClass.id}/assignments`} className="mt-3 inline-block text-sm text-brand-blue-400 hover:underline">
        Assignments →
      </Link>
      <div className="mt-8">
        <RosterManager classId={schoolClass.id} initialRoster={roster} />
      </div>
    </div>
  );
}
