import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import GoalsManager from "@/components/GoalsManager";
import LearningPageLayout from "@/components/LearningPageLayout";
import type { Course, PersonalGoal } from "@/lib/learning";

export const metadata: Metadata = { title: "Personal Goals" };
export const instant = false;

export default async function GoalsPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: goals }, { data: courses }] = await Promise.all([
    supabase
      .from("personal_goals")
      .select("*")
      .eq("customer_id", user.id)
      .order("target_date", { ascending: true, nullsFirst: false })
      .returns<PersonalGoal[]>(),
    supabase.from("courses").select("*").eq("customer_id", user.id).order("name", { ascending: true }).returns<Course[]>(),
  ]);

  return (
    <LearningPageLayout
      title="Personal Goals"
      description="Set longer-term learning goals, separate from day-to-day assignments — optionally tied to a course, with a target date if you want one."
    >
      <GoalsManager initialGoals={goals ?? []} courses={courses ?? []} />
    </LearningPageLayout>
  );
}
