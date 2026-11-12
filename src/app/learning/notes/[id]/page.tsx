import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import NoteForm from "@/components/NoteForm";
import QuizGenerator from "@/components/QuizGenerator";
import type { Course, StudentNote } from "@/lib/learning";

export const metadata: Metadata = { title: "Edit Note" };
export const instant = false;

export default async function EditNotePage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: note } = await supabase.from("student_notes").select("*").eq("id", id).single<StudentNote>();
  if (!note || note.customer_id !== user.id) return notFound();

  const { data: courses } = await supabase
    .from("courses")
    .select("*")
    .eq("customer_id", user.id)
    .order("name", { ascending: true })
    .returns<Course[]>();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/learning/notes" className="text-sm text-brand-blue-400 hover:underline">← Your notes</Link>
      <h2 className="mt-4 text-2xl font-bold">{note.title}</h2>
      <NoteForm note={note} courses={courses ?? []} />
      {note.body.trim() && <QuizGenerator sourceText={note.body} />}
    </div>
  );
}
