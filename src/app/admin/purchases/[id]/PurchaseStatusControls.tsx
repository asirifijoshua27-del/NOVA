"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { PurchaseStatus } from "@/lib/products";

export default function PurchaseStatusControls({ purchaseId, status }: { purchaseId: string; status: PurchaseStatus }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function setStatus(next: PurchaseStatus) {
    setSaving(true);
    setError("");
    const supabase = createClient();
    const { error: updateError } = await supabase.from("purchases").update({ status: next }).eq("id", purchaseId);
    setSaving(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="card-surface rounded-2xl p-5">
      <h2 className="text-sm font-semibold text-white/70">Verify payment</h2>
      <p className="mt-2 text-xs text-white/50">
        Check the customer&apos;s payment reference against your Mobile Money/bank account before marking this paid.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setStatus("paid")}
          disabled={saving || status === "paid"}
          className="rounded-full bg-emerald-500/80 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Mark as Paid
        </button>
        <button
          type="button"
          onClick={() => setStatus("cancelled")}
          disabled={saving || status === "cancelled"}
          className="rounded-full border border-red-400/40 px-4 py-2 text-sm font-semibold text-red-300 disabled:opacity-50"
        >
          Cancel order
        </button>
        {status !== "pending_payment" && (
          <button
            type="button"
            onClick={() => setStatus("pending_payment")}
            disabled={saving}
            className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-50"
          >
            Revert to pending
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  );
}
