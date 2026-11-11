import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import NoteForm from "@/components/NoteForm";
import type { Course } from "@/lib/learning";

export const metadata: Metadata = { title: "New Note" };
export const instant = false;

export default async function NewNotePage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: courses } = await supabase
    .from("courses")
    .select("*")
    .eq("customer_id", user.id)
    .order("name", { ascending: true })
    .returns<Course[]>();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/learning/notes" className="text-sm text-brand-blue-400 hover:underline">← Your notes</Link>
      <h2 className="mt-4 text-2xl font-bold">New Note</h2>
      <NoteForm courses={courses ?? []} />
    </div>
  );
}
