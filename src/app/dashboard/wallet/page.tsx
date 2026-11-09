import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import { CREDIT_TRANSACTION_LABELS, type CreditTransaction, type Wallet } from "@/lib/credits";

export const metadata: Metadata = { title: "Your Credit Wallet" };
export const instant = false;

export default async function WalletPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: wallet }, { data: transactions }] = await Promise.all([
    supabase.from("wallets").select("*").eq("customer_id", user.id).maybeSingle<Wallet>(),
    supabase
      .from("credit_transactions")
      .select("*")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50)
      .returns<CreditTransaction[]>(),
  ]);

  const balance = wallet?.balance ?? 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Your Credit Wallet</h1>
        <Link href="/dashboard" className="text-sm text-brand-blue-400 hover:underline">← Dashboard</Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="card-surface rounded-xl p-5">
          <p className="text-xs uppercase tracking-wide text-white/50">Available credits</p>
          <p className="mt-1 text-3xl font-extrabold text-brand-gold-400">{balance.toLocaleString()}</p>
        </div>
        <div className="card-surface rounded-xl p-5">
          <p className="text-xs uppercase tracking-wide text-white/50">Total purchased</p>
          <p className="mt-1 text-2xl font-bold">{(wallet?.total_purchased ?? 0).toLocaleString()}</p>
        </div>
        <div className="card-surface rounded-xl p-5">
          <p className="text-xs uppercase tracking-wide text-white/50">Total spent</p>
          <p className="mt-1 text-2xl font-bold">{(wallet?.total_spent ?? 0).toLocaleString()}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/credits" className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-5 py-2.5 text-sm font-semibold text-white">
          + Buy more credits
        </Link>
        <Link href="/dashboard/studio" className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold hover:bg-white/10">
          Open AI Studio →
        </Link>
      </div>

      <h2 className="mt-10 text-lg font-bold">Transaction history</h2>
      {(!transactions || transactions.length === 0) ? (
        <p className="mt-4 text-sm text-white/60">No credit activity yet.</p>
      ) : (
        <div className="mt-4 space-y-2">
          {transactions.map((t) => (
            <div key={t.id} className="card-surface flex items-center justify-between gap-3 rounded-xl p-4">
              <div>
                <p className="text-sm font-semibold">{t.description ?? CREDIT_TRANSACTION_LABELS[t.type]}</p>
                <p className="text-xs text-white/50">{new Date(t.created_at).toLocaleString()}</p>
              </div>
              <div className="text-right">
                <p className={`font-semibold ${t.amount >= 0 ? "text-emerald-300" : "text-white/80"}`}>
                  {t.amount >= 0 ? "+" : ""}
                  {t.amount.toLocaleString()}
                </p>
                <p className="text-xs text-white/40">balance {t.balance_after.toLocaleString()}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
