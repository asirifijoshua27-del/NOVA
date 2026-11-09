"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { CreditPackage } from "@/lib/credits";

export default function BuyCreditsForm({
  packages,
  paystackEnabled,
}: {
  packages: CreditPackage[];
  paystackEnabled: boolean;
}) {
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function handleBuy(pkg: CreditPackage) {
    setError("");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login?redirect=/credits");
      return;
    }

    setLoadingId(pkg.id);
    try {
      const purchaseRes = await fetch("/api/credits/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId: pkg.id }),
      });
      const purchaseJson = await purchaseRes.json();
      if (!purchaseRes.ok) throw new Error(purchaseJson.error ?? "Could not start checkout.");

      const payRes = await fetch("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purchaseId: purchaseJson.purchaseId }),
      });
      const payJson = await payRes.json();
      if (!payRes.ok) throw new Error(payJson.error ?? "Could not start payment.");

      window.location.href = payJson.authorizationUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoadingId(null);
    }
  }

  if (!paystackEnabled) {
    return (
      <div className="mt-10 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
        Online payment isn&apos;t configured yet — credit packages will be purchasable once Paystack
        is connected (see README).
      </div>
    );
  }

  if (packages.length === 0) {
    return <p className="mt-10 text-sm text-white/50">No credit packages are available right now.</p>;
  }

  return (
    <div className="mt-10">
      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {packages.map((pkg) => (
          <div key={pkg.id} className="card-surface flex flex-col rounded-2xl p-6">
            <h2 className="text-lg font-bold">{pkg.name}</h2>
            <p className="mt-1 text-3xl font-extrabold text-brand-gold-400">GH₵{pkg.price}</p>
            <p className="mt-2 text-sm text-white/70">
              {pkg.credits.toLocaleString()} credits
              {pkg.bonus_credits > 0 && (
                <span className="text-emerald-300"> + {pkg.bonus_credits.toLocaleString()} bonus</span>
              )}
            </p>
            {pkg.description && <p className="mt-3 flex-1 text-xs text-white/50">{pkg.description}</p>}
            <button
              type="button"
              onClick={() => handleBuy(pkg)}
              disabled={loadingId !== null}
              className="mt-5 w-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {loadingId === pkg.id ? "Starting…" : "Buy now"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
