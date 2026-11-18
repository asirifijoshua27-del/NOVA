import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import BudgetManager from "@/components/BudgetManager";
import LearningPageLayout from "@/components/LearningPageLayout";
import type { BudgetCategory, BudgetTransaction } from "@/lib/learning";

export const metadata: Metadata = { title: "Budget" };
export const instant = false;

function firstOfMonthIso() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
}

export default async function BudgetPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: categories }, { data: transactions }] = await Promise.all([
    supabase.from("budget_categories").select("*").eq("customer_id", user.id).order("name", { ascending: true }).returns<BudgetCategory[]>(),
    supabase
      .from("budget_transactions")
      .select("*")
      .eq("customer_id", user.id)
      .gte("occurred_on", firstOfMonthIso())
      .order("occurred_on", { ascending: false })
      .returns<BudgetTransaction[]>(),
  ]);

  return (
    <LearningPageLayout
      title="Budget"
      description="Track personal income and expenses — optionally against categories with a monthly limit. Shows the current month only."
    >
      <BudgetManager initialCategories={categories ?? []} initialTransactions={transactions ?? []} />
    </LearningPageLayout>
  );
}
