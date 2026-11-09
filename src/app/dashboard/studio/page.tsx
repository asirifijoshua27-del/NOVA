import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { isImageGenerationConfigured } from "@/lib/imageGeneration";
import { isVideoGenerationConfigured } from "@/lib/videoGeneration";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import StudioApp from "@/components/StudioApp";
import BackgroundRemovalTool from "@/components/BackgroundRemovalTool";
import {
  GENERATION_JOB_STATUS_COLORS,
  GENERATION_JOB_STATUS_LABELS,
  type GenerationJob,
  type GenerationPricing,
  type Wallet,
} from "@/lib/credits";

export const metadata: Metadata = { title: "AI Image & Video Studio" };
export const instant = false;

export default async function StudioPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: wallet }, { data: pricing }, { data: jobs }] = await Promise.all([
    supabase.from("wallets").select("*").eq("customer_id", user.id).maybeSingle<Wallet>(),
    supabase.from("generation_pricing").select("*").eq("is_active", true).returns<GenerationPricing[]>(),
    supabase
      .from("generation_jobs")
      .select("*")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20)
      .returns<GenerationJob[]>(),
  ]);

  const jobsWithUrls = await Promise.all(
    (jobs ?? []).map(async (job) => {
      const paths = job.output?.imagePaths ?? (job.output?.imagePath ? [job.output.imagePath] : []);
      const urls = await Promise.all(
        paths.map(async (path) => {
          const { data } = await supabase.storage.from("generated-media").createSignedUrl(path, 3600);
          return data?.signedUrl ?? null;
        }),
      );
      return { ...job, urls: urls.filter((u): u is string => Boolean(u)) };
    }),
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">AI Image &amp; Video Studio</h1>
        <div className="flex gap-3">
          <Link href="/dashboard/wallet" className="text-sm text-brand-blue-400 hover:underline">Wallet →</Link>
          <Link href="/dashboard" className="text-sm text-brand-blue-400 hover:underline">← Dashboard</Link>
        </div>
      </div>
      <p className="mt-2 text-sm text-white/60">
        Generate images from a text prompt, create variations or enhance an existing one, or try
        AI video — each costs the credits shown below, deducted from your wallet.
      </p>

      <StudioApp
        balance={wallet?.balance ?? 0}
        pricing={pricing ?? []}
        imageEnabled={isImageGenerationConfigured()}
        videoEnabled={isVideoGenerationConfigured()}
      />

      <BackgroundRemovalTool />

      <h2 className="mt-10 text-lg font-bold">Generation history</h2>
      {jobsWithUrls.length === 0 ? (
        <p className="mt-4 text-sm text-white/60">No generations yet — try the studio above.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {jobsWithUrls.map((job) => (
            <div key={job.id} className="card-surface rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{job.service_key.replace(/_/g, " ")}</p>
                  <p className="text-xs text-white/50">
                    {new Date(job.created_at).toLocaleString()} · {job.credit_cost} credits
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${GENERATION_JOB_STATUS_COLORS[job.status]}`}>
                  {GENERATION_JOB_STATUS_LABELS[job.status]}
                </span>
              </div>
              {job.error && <p className="mt-2 text-xs text-red-400">{job.error}</p>}
              {job.urls.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-3">
                  {job.urls.map((url) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={url} src={url} alt="Generated" className="h-28 w-28 rounded-lg object-cover" />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
