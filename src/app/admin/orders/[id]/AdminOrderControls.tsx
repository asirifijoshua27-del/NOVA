"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, type Order } from "@/lib/orders";

export default function AdminOrderControls({ order }: { order: Order }) {
  const router = useRouter();
  const [status, setStatus] = useState(order.status);
  const [price, setPrice] = useState(order.price != null ? String(order.price) : "");
  const [revisionsIncluded, setRevisionsIncluded] = useState(String(order.revisions_included));
  const [revisionsUsed, setRevisionsUsed] = useState(String(order.revisions_used));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSaved(false);

    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("orders")
      .update({
        status,
        price: price === "" ? null : Number(price),
        revisions_included: Number(revisionsIncluded),
        revisions_used: Number(revisionsUsed),
      })
      .eq("id", order.id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    setSaved(true);
    setSaving(false);
    router.refresh();
  }

  return (
    <form onSubmit={handleSave} className="card-surface space-y-4 rounded-2xl p-5">
      <h2 className="text-sm font-semibold text-white/70">Manage order</h2>

      <div>
        <label htmlFor="status" className="text-xs font-medium text-white/60">Status</label>
        <select
          id="status"
          value={status}
          onChange={(e) => setStatus(e.target.value as Order["status"])}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        >
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="price" className="text-xs font-medium text-white/60">Price (GH₵)</label>
        <input
          id="price"
          type="number"
          min="0"
          step="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="revisionsIncluded" className="text-xs font-medium text-white/60">Revisions included</label>
          <input
            id="revisionsIncluded"
            type="number"
            min="0"
            value={revisionsIncluded}
            onChange={(e) => setRevisionsIncluded(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>
        <div>
          <label htmlFor="revisionsUsed" className="text-xs font-medium text-white/60">Revisions used</label>
          <input
            id="revisionsUsed"
            type="number"
            min="0"
            value={revisionsUsed}
            onChange={(e) => setRevisionsUsed(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}
      {saved && !error && <p className="text-sm text-emerald-400">Saved.</p>}

      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
