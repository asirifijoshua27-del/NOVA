import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import LearningPageLayout from "@/components/LearningPageLayout";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { RESEARCH_PROJECT_STATUS_COLORS, type ResearchProject } from "@/lib/research";

export const metadata: Metadata = { title: "AI Research & PDF Studio" };
export const instant = false;

export default async function ResearchDashboardPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: projects } = await supabase
    .from("research_projects")
    .select("*")
    .eq("customer_id", user.id)
    .order("updated_at", { ascending: false })
    .returns<ResearchProject[]>();

  const allProjects = projects ?? [];
  const active = allProjects.filter((p) => p.status !== "archived");
  const archived = allProjects.filter((p) => p.status === "archived");

  return (
    <LearningPageLayout
      title="AI Research & PDF Studio"
      description="Move from an assignment question to a researched, cited, downloadable document. This stage covers project setup — research assistance, citations, and PDF export come in later stages."
      action={<Button href="/learning/research/new">+ New project</Button>}
    >
      <div className="space-y-3">
        {active.length === 0 && <EmptyState message="No research projects yet — create your first one above." />}
        {active.map((p) => (
          <Link key={p.id} href={`/learning/research/${p.id}`} className="block">
            <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3 hover:border-brand-purple-400/40">
              <div>
                <p className="font-semibold">{p.title}</p>
                <p className="mt-1 text-xs text-white/50">
                  {p.subject ? `${p.subject} · ` : ""}{new Date(p.updated_at).toLocaleDateString()}
                </p>
              </div>
              <StatusBadge label={p.status} colorClassName={RESEARCH_PROJECT_STATUS_COLORS[p.status]} />
            </Card>
          </Link>
        ))}
      </div>

      {archived.length > 0 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold text-white/60">Archived</h2>
          <div className="mt-3 space-y-2">
            {archived.map((p) => (
              <Link key={p.id} href={`/learning/research/${p.id}`} className="block">
                <Card padding="sm" className="flex items-center justify-between gap-3 text-sm opacity-70 hover:opacity-100">
                  <span>{p.title}</span>
                  <StatusBadge label={p.status} colorClassName={RESEARCH_PROJECT_STATUS_COLORS[p.status]} />
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}
    </LearningPageLayout>
  );
}
