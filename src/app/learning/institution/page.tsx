import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import InstitutionManager from "@/components/InstitutionManager";
import LearningPageLayout from "@/components/LearningPageLayout";
import type { ClassSummaryRow, Institution, InstitutionMembership } from "@/lib/institution";

export const metadata: Metadata = { title: "Institution" };
export const instant = false;

export default async function InstitutionPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: membership } = await supabase
    .from("institution_memberships")
    .select("*")
    .eq("customer_id", user.id)
    .maybeSingle<InstitutionMembership>();

  let institution: Institution | null = null;
  let teachers: { customer_id: string; full_name: string | null }[] = [];
  let classSummary: ClassSummaryRow[] = [];

  if (membership) {
    const { data: institutionRow } = await supabase
      .from("institutions")
      .select("*")
      .eq("id", membership.institution_id)
      .maybeSingle<Institution>();
    institution = institutionRow;

    if (membership.role === "admin" && institution) {
      const [{ data: memberRows }, { data: summaryRows }] = await Promise.all([
        supabase
          .from("institution_memberships")
          .select("customer_id, profiles(full_name)")
          .eq("institution_id", institution.id)
          .eq("role", "teacher"),
        supabase.rpc("institution_class_summary", { p_institution_id: institution.id }),
      ]);

      teachers = (memberRows ?? []).map((row) => ({
        customer_id: row.customer_id as string,
        full_name: (row.profiles as unknown as { full_name: string | null } | null)?.full_name ?? null,
      }));
      classSummary = (summaryRows ?? []) as ClassSummaryRow[];
    }
  }

  return (
    <LearningPageLayout
      title="Institution"
      description="Group your classes under one organization — create one to become its admin, or join with an invite code as a teacher."
    >
      <InstitutionManager membership={membership} institution={institution} teachers={teachers} classSummary={classSummary} />
    </LearningPageLayout>
  );
}
