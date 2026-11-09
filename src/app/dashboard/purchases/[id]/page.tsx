import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import PurchaseStatusBadge from "@/components/PurchaseStatusBadge";
import type { Product, Purchase, PurchaseItem } from "@/lib/products";

export const metadata: Metadata = { title: "Purchase Details" };
export const instant = false;

export default async function PurchasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: purchase } = await supabase.from("purchases").select("*").eq("id", id).single<Purchase>();
  if (!purchase || purchase.customer_id !== user.id) return notFound();

  const { data: transaction } = await supabase
    .from("transactions")
    .select("provider, reference, status, paid_at")
    .eq("purchase_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const creditPackage = purchase.credit_package_id
    ? (
        await supabase
          .from("credit_packages")
          .select("name, credits, bonus_credits")
          .eq("id", purchase.credit_package_id)
          .maybeSingle()
      ).data
    : null;

  const { data: itemRows } = purchase.credit_package_id
    ? { data: [] }
    : await supabase
        .from("purchase_items")
        .select("*, product:products(*)")
        .eq("purchase_id", id)
        .returns<(PurchaseItem & { product: Product })[]>();

  const items = await Promise.all(
    (itemRows ?? []).map(async (item) => {
      let downloadUrl: string | null = null;
      if (purchase.status === "paid" && item.product.file_path) {
        const { data: signed } = await supabase.storage
          .from("product-files")
          .createSignedUrl(item.product.file_path, 3600);
        downloadUrl = signed?.signedUrl ?? null;
      }
      return { ...item, downloadUrl };
    }),
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Link href="/dashboard/purchases" className="text-sm text-brand-blue-400 hover:underline">← Your purchases</Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold">Order from {new Date(purchase.created_at).toLocaleDateString()}</h1>
        <PurchaseStatusBadge status={purchase.status} />
      </div>

      {purchase.status === "pending_payment" && (
        <div className="mt-6 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          We&apos;re verifying your payment{purchase.payment_reference ? ` (reference: ${purchase.payment_reference})` : ""}.
          Downloads unlock automatically once confirmed — usually within a few hours.
        </div>
      )}
      {purchase.status === "cancelled" && (
        <div className="mt-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200">
          This order was cancelled. Contact us on WhatsApp if you think this is a mistake.
        </div>
      )}

      {creditPackage && (
        <div className="card-surface mt-6 rounded-xl p-5">
          <p className="font-semibold">
            {creditPackage.credits + creditPackage.bonus_credits} credits — {creditPackage.name} package
          </p>
          {purchase.status === "paid" ? (
            <>
              <p className="mt-1 text-sm text-emerald-300">Added to your wallet.</p>
              <Link href="/dashboard/wallet" className="mt-3 inline-block text-sm font-medium text-brand-blue-400 hover:underline">
                View your wallet →
              </Link>
            </>
          ) : (
            <p className="mt-1 text-sm text-white/50">Credits are added automatically once payment is confirmed.</p>
          )}
        </div>
      )}

      <div className="mt-6 space-y-3">
        {items.map((item) => (
          <div key={item.id} className="card-surface flex flex-wrap items-center justify-between gap-4 rounded-xl p-4">
            <div>
              <p className="font-semibold">{item.product.name} × {item.quantity}</p>
              <p className="text-xs text-white/50">GH₵{item.unit_price} each</p>
            </div>
            {item.downloadUrl ? (
              <a href={item.downloadUrl} target="_blank" rel="noopener noreferrer" className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white">
                Download
              </a>
            ) : (
              <span className="text-sm text-white/30">Locked</span>
            )}
          </div>
        ))}
      </div>

      <div className="card-surface mt-6 flex items-center justify-between rounded-xl p-4">
        <p className="font-semibold">Total paid</p>
        <p className="text-xl font-bold text-brand-gold-400">GH₵{purchase.total}</p>
      </div>

      {transaction && (
        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-white/50">
          Paid via {transaction.provider === "paystack" ? "Paystack" : transaction.provider} · ref: {transaction.reference}
          {transaction.paid_at && ` · ${new Date(transaction.paid_at).toLocaleString()}`}
        </div>
      )}
    </div>
  );
}
