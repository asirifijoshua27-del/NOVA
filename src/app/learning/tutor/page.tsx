import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import TutorChat from "@/components/TutorChat";
import type { Course } from "@/lib/learning";

export const metadata: Metadata = { title: "AI Tutor" };
export const instant = false;

export default async function TutorPage() {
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
    <div>
      <h1 className="text-2xl font-bold">AI Tutor</h1>
      <p className="mt-2 text-sm text-white/60">
        Ask questions, get concepts explained, and work through problems — optionally
        scoped to one of your courses. This tutor doesn&apos;t see your notes, documents,
        or lecture recordings; it reasons from general knowledge, the same way the
        site-wide chat assistant does.
      </p>

      <TutorChat courses={courses ?? []} />
    </div>
  );
}
