import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { isAiConfigured } from "@/lib/ai";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import CvBuilderForm from "@/components/CvBuilderForm";
import {
  GENERATION_JOB_STATUS_COLORS,
  GENERATION_JOB_STATUS_LABELS,
  type GenerationJob,
  type GenerationPricing,
  type Wallet,
} from "@/lib/credits";

export const metadata: Metadata = { title: "AI CV Builder" };
export const instant = false;

export default async function CvBuilderPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: wallet }, { data: pricing }, { data: jobs }] = await Promise.all([
    supabase.from("wallets").select("*").eq("customer_id", user.id).maybeSingle<Wallet>(),
    supabase.from("generation_pricing").select("*").eq("service_key", "cv_builder").maybeSingle<GenerationPricing>(),
    supabase
      .from("generation_jobs")
      .select("*")
      .eq("customer_id", user.id)
      .eq("service_key", "cv_builder")
      .order("created_at", { ascending: false })
      .limit(10)
      .returns<GenerationJob[]>(),
  ]);

  const history = await Promise.all(
    (jobs ?? []).map(async (job) => {
      let url: string | null = null;
      if (job.output?.documentPath) {
        const { data } = await supabase.storage.from("generated-media").createSignedUrl(job.output.documentPath, 3600);
        url = data?.signedUrl ?? null;
      }
      return { ...job, url };
    }),
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">AI CV Builder</h1>
        <Link href="/dashboard" className="text-sm text-brand-blue-400 hover:underline">← Dashboard</Link>
      </div>
      <p className="mt-2 text-sm text-white/60">
        Fill in your own details and notes — AI only polishes your wording, it never invents a job,
        employer or qualification you didn&apos;t mention — then download a real, editable .docx file.
      </p>

      {!pricing ? (
        <div className="mt-6 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          The CV builder isn&apos;t set up yet — re-run <code>supabase/schema.sql</code> to add it.
        </div>
      ) : (
        <CvBuilderForm cost={pricing.credit_cost} balance={wallet?.balance ?? 0} aiEnabled={isAiConfigured()} />
      )}

      {history.length > 0 && (
        <>
          <h2 className="mt-10 text-lg font-bold">Your CVs</h2>
          <div className="mt-4 space-y-3">
            {history.map((job) => (
              <div key={job.id} className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
                <p className="text-xs text-white/50">{new Date(job.created_at).toLocaleString()}</p>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${GENERATION_JOB_STATUS_COLORS[job.status]}`}>
                    {GENERATION_JOB_STATUS_LABELS[job.status]}
                  </span>
                  {job.url && (
                    <a href={job.url} className="text-sm font-medium text-brand-blue-400 hover:underline">
                      Download →
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
