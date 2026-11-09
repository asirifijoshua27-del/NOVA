import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import PurchaseStatusBadge from "@/components/PurchaseStatusBadge";
import type { Product, Purchase, PurchaseItem } from "@/lib/products";
import PurchaseStatusControls from "./PurchaseStatusControls";

export const metadata: Metadata = { title: "Admin — Purchase" };
export const instant = false;

export default async function AdminPurchasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user || user.role !== "admin") return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: purchase } = await supabase
    .from("purchases")
    .select("*, customer:profiles(full_name, email, phone)")
    .eq("id", id)
    .single<Purchase & { customer: { full_name: string | null; email: string; phone: string | null } | null }>();

  if (!purchase) return notFound();

  const { data: items } = purchase.credit_package_id
    ? { data: null }
    : await supabase
        .from("purchase_items")
        .select("*, product:products(name)")
        .eq("purchase_id", id)
        .returns<(PurchaseItem & { product: Pick<Product, "name"> })[]>();

  const creditPackage = purchase.credit_package_id
    ? (
        await supabase
          .from("credit_packages")
          .select("name, credits, bonus_credits")
          .eq("id", purchase.credit_package_id)
          .maybeSingle()
      ).data
    : null;

  const { data: transactions } = await supabase
    .from("transactions")
    .select("id, provider, reference, status, amount, paid_at, created_at")
    .eq("purchase_id", id)
    .order("created_at", { ascending: false });

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Link href="/admin/purchases" className="text-sm text-brand-blue-400 hover:underline">← All purchases</Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">GH₵{purchase.total}</h1>
          <p className="mt-1 text-sm text-white/60">
            {purchase.customer?.full_name ?? "—"} ({purchase.customer?.email}){purchase.customer?.phone ? ` · ${purchase.customer.phone}` : ""}
          </p>
        </div>
        <PurchaseStatusBadge status={purchase.status} />
      </div>

      {purchase.payment_reference && (
        <div className="card-surface mt-6 rounded-xl p-4">
          <p className="text-xs uppercase tracking-wide text-white/50">Payment reference</p>
          <p className="mt-1 font-mono text-sm">{purchase.payment_reference}</p>
        </div>
      )}

      <div className="mt-6 card-surface rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-white/70">{creditPackage ? "Credit top-up" : "Items"}</h2>
        <div className="mt-3 space-y-2">
          {creditPackage ? (
            <div className="flex justify-between text-sm">
              <span>{creditPackage.name} — {creditPackage.credits + creditPackage.bonus_credits} credits</span>
              <span>GH₵{purchase.total}</span>
            </div>
          ) : (
            items?.map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span>{item.product.name} × {item.quantity}</span>
                <span>GH₵{(item.unit_price * item.quantity).toFixed(2)}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {transactions && transactions.length > 0 && (
        <div className="mt-6 card-surface rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-white/70">Payment attempts</h2>
          <div className="mt-3 space-y-2">
            {transactions.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-mono text-xs text-white/60">{t.reference}</span>
                <span className="text-xs text-white/40">{t.provider} · GH₵{t.amount}</span>
                <span className={`text-xs font-semibold ${t.status === "success" ? "text-emerald-300" : t.status === "pending" ? "text-amber-300" : "text-red-300"}`}>
                  {t.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6">
        <PurchaseStatusControls purchaseId={purchase.id} status={purchase.status} />
      </div>
    </div>
  );
}
