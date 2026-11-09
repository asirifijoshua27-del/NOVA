import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import AdminCreditsManager from "@/components/AdminCreditsManager";
import type { CreditPackage, GenerationPricing } from "@/lib/credits";

export const metadata: Metadata = { title: "Admin — Credits & Pricing" };
export const instant = false;

export default async function AdminCreditsPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user || user.role !== "admin") return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: packages }, { data: pricing }] = await Promise.all([
    supabase.from("credit_packages").select("*").order("sort_order", { ascending: true }).returns<CreditPackage[]>(),
    supabase.from("generation_pricing").select("*").order("category", { ascending: true }).returns<GenerationPricing[]>(),
  ]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Credits &amp; Pricing</h1>
        <Link href="/admin" className="text-sm text-brand-blue-400 hover:underline">← Admin home</Link>
      </div>
      <p className="mt-2 text-sm text-white/60">
        Edit what customers pay in GHS for credits, and how many credits each AI generation
        service costs. Changes apply immediately to new purchases/generations.
      </p>

      <AdminCreditsManager initialPackages={packages ?? []} initialPricing={pricing ?? []} />
    </div>
  );
}
