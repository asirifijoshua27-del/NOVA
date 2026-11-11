import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import SubjectsManager from "@/components/SubjectsManager";
import CourseEditForm from "@/components/CourseEditForm";
import type { Course, Subject } from "@/lib/learning";

export const metadata: Metadata = { title: "Course Details" };
export const instant = false;

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: course } = await supabase.from("courses").select("*").eq("id", id).single<Course>();
  if (!course || course.customer_id !== user.id) return notFound();

  const { data: subjects } = await supabase
    .from("subjects")
    .select("*")
    .eq("course_id", id)
    .order("created_at", { ascending: true })
    .returns<Subject[]>();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/learning/courses" className="text-sm text-brand-blue-400 hover:underline">← Your courses</Link>
      <h2 className="mt-4 text-2xl font-bold">{course.name}</h2>

      <CourseEditForm course={course} />
      <SubjectsManager courseId={course.id} initialSubjects={subjects ?? []} />
    </div>
  );
}
