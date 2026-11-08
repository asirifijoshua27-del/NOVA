import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import PurchaseStatusBadge from "@/components/PurchaseStatusBadge";
import type { Purchase } from "@/lib/products";

export const metadata: Metadata = { title: "Your Purchases" };
export const instant = false;

export default async function PurchasesPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: purchases } = await supabase
    .from("purchases")
    .select("*")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false })
    .returns<Purchase[]>();

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Link href="/dashboard" className="text-sm text-brand-blue-400 hover:underline">← Dashboard</Link>
      <h1 className="mt-4 text-3xl font-extrabold">Your purchases</h1>

      {(!purchases || purchases.length === 0) ? (
        <div className="mt-6">
          <p className="text-sm text-white/60">No purchases yet.</p>
          <Link href="/marketplace" className="mt-4 inline-block text-sm font-medium text-brand-blue-400 hover:underline">
            Browse products →
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {purchases.map((p) => (
            <Link
              key={p.id}
              href={`/dashboard/purchases/${p.id}`}
              className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 hover:border-brand-purple-400/40"
            >
              <div>
                <p className="font-semibold">GH₵{p.total}</p>
                <p className="text-xs text-white/50">{new Date(p.created_at).toLocaleDateString()}</p>
              </div>
              <PurchaseStatusBadge status={p.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
