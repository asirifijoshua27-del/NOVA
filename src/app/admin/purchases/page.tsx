import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import PurchaseStatusBadge from "@/components/PurchaseStatusBadge";
import type { Purchase } from "@/lib/products";

export const metadata: Metadata = { title: "Admin — Purchases" };
export const instant = false;

export default async function AdminPurchasesPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user || user.role !== "admin") return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: purchases } = await supabase
    .from("purchases")
    .select("*, customer:profiles(full_name, email), credit_package:credit_packages(name)")
    .order("created_at", { ascending: false })
    .returns<
      (Purchase & {
        customer: { full_name: string | null; email: string } | null;
        credit_package: { name: string } | null;
      })[]
    >();

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Purchases</h1>
        <Link href="/admin" className="text-sm text-brand-blue-400 hover:underline">← Admin home</Link>
      </div>

      <div className="mt-8 space-y-3">
        {(!purchases || purchases.length === 0) && <p className="text-sm text-white/50">No purchases yet.</p>}
        {purchases?.map((p) => (
          <Link
            key={p.id}
            href={`/admin/purchases/${p.id}`}
            className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 hover:border-brand-purple-400/40"
          >
            <div>
              <p className="font-semibold">
                GH₵{p.total} {p.credit_package && <span className="text-brand-purple-300">· {p.credit_package.name} credits</span>}
              </p>
              <p className="text-xs text-white/50">
                {p.customer?.full_name ?? p.customer?.email} · {new Date(p.created_at).toLocaleDateString()}
                {p.payment_reference && ` · ref: ${p.payment_reference}`}
              </p>
            </div>
            <PurchaseStatusBadge status={p.status} />
          </Link>
        ))}
      </div>
    </div>
  );
}
