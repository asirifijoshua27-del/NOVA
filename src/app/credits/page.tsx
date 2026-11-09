import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isPaystackConfigured } from "@/lib/paystack";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import BuyCreditsForm from "./BuyCreditsForm";
import type { CreditPackage } from "@/lib/credits";

export const metadata: Metadata = { title: "Buy Credits" };
export const instant = false;

export default async function CreditsPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: packages } = await supabase
    .from("credit_packages")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .returns<CreditPackage[]>();

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-extrabold">Buy Credits</h1>
      <p className="mt-3 max-w-2xl text-white/60">
        Credits power the AI Image &amp; Video Studio, the free background-removal
        tool, and the AI CV builder — generate AI images and video once enabled,
        by spending credits instead of paying per request.
      </p>

      <BuyCreditsForm packages={packages ?? []} paystackEnabled={isPaystackConfigured()} />
    </div>
  );
}
