import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import StudentProfileForm from "@/components/StudentProfileForm";
import type { StudentProfile } from "@/lib/learning";

export const metadata: Metadata = { title: "Settings" };
export const instant = false;

export default async function LearningProfilePage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("student_profiles")
    .select("*")
    .eq("customer_id", user.id)
    .maybeSingle<StudentProfile>();

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold">Settings</h1>
      <p className="mt-2 text-sm text-white/60">Your learning profile — visible only to you.</p>
      <StudentProfileForm profile={profile} />
    </div>
  );
}
