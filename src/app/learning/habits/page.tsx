import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import HabitsManager from "@/components/HabitsManager";
import { recentDates } from "@/lib/habits";
import type { HabitLog, PersonalHabit } from "@/lib/learning";

export const metadata: Metadata = { title: "Habits" };
export const instant = false;

export default async function HabitsPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: habits } = await supabase
    .from("personal_habits")
    .select("*")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false })
    .returns<PersonalHabit[]>();

  const habitIds = (habits ?? []).map((h) => h.id);
  const windowStart = recentDates(14)[0];

  const { data: logs } =
    habitIds.length > 0
      ? await supabase
          .from("habit_logs")
          .select("*")
          .in("habit_id", habitIds)
          .gte("log_date", windowStart)
          .returns<HabitLog[]>()
      : { data: [] as HabitLog[] };

  return (
    <div>
      <h1 className="text-2xl font-bold">Habits</h1>
      <p className="mt-2 text-sm text-white/60">
        Track recurring study habits — check off each day you keep one up and watch your
        streak build. A streak resets if you miss a day, but your history stays.
      </p>
      <HabitsManager initialHabits={habits ?? []} initialLogs={logs ?? []} />
    </div>
  );
}
