import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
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
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">AI Research &amp; PDF Studio</h1>
          <p className="mt-2 text-sm text-white/60">
            Move from an assignment question to a researched, cited, downloadable document.
            This stage covers project setup — research assistance, citations, and PDF
            export come in later stages.
          </p>
        </div>
        <Link
          href="/learning/research/new"
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white"
        >
          + New project
        </Link>
      </div>

      <div className="mt-6 space-y-3">
        {active.length === 0 && (
          <p className="text-sm text-white/50">No research projects yet — create your first one above.</p>
        )}
        {active.map((p) => (
          <Link
            key={p.id}
            href={`/learning/research/${p.id}`}
            className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 hover:border-brand-purple-400/40"
          >
            <div>
              <p className="font-semibold">{p.title}</p>
              <p className="mt-1 text-xs text-white/50">
                {p.subject ? `${p.subject} · ` : ""}{new Date(p.updated_at).toLocaleDateString()}
              </p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${RESEARCH_PROJECT_STATUS_COLORS[p.status]}`}>
              {p.status}
            </span>
          </Link>
        ))}
      </div>

      {archived.length > 0 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold text-white/60">Archived</h2>
          <div className="mt-3 space-y-2">
            {archived.map((p) => (
              <Link
                key={p.id}
                href={`/learning/research/${p.id}`}
                className="card-surface flex items-center justify-between gap-3 rounded-xl p-3 text-sm opacity-70 hover:opacity-100"
              >
                <span>{p.title}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${RESEARCH_PROJECT_STATUS_COLORS[p.status]}`}>
                  {p.status}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
