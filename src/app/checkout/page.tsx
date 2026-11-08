"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getCart, clearCart, type CartItem } from "@/lib/cart";
import { MANUAL_PAYMENT_INSTRUCTIONS, type Product } from "@/lib/products";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";

type Line = { item: CartItem; product: Product };

export default function CheckoutPage() {
  const router = useRouter();
  const [lines, setLines] = useState<Line[] | null>(null);
  const [reference, setReference] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const items = getCart();
      if (items.length === 0) {
        setLines([]);
        return;
      }
      const supabase = createClient();
      const { data: products } = await supabase
        .from("products")
        .select("*")
        .in("id", items.map((i) => i.productId))
        .returns<Product[]>();

      const byId = new Map((products ?? []).map((p) => [p.id, p]));
      setLines(
        items
          .filter((i) => byId.has(i.productId))
          .map((item) => ({ item, product: byId.get(item.productId)! })),
      );
    }
    load();
  }, []);

  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const total = (lines ?? []).reduce((sum, l) => sum + l.product.price * l.item.quantity, 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!lines || lines.length === 0) return;
    setSubmitting(true);
    setError("");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("Your session expired — please log in again.");
      setSubmitting(false);
      return;
    }

    const { data: purchase, error: purchaseError } = await supabase
      .from("purchases")
      .insert({
        customer_id: user.id,
        total,
        payment_reference: reference.trim() || null,
      })
      .select("id")
      .single();

    if (purchaseError || !purchase) {
      setError(purchaseError?.message ?? "Could not create the purchase.");
      setSubmitting(false);
      return;
    }

    const { error: itemsError } = await supabase.from("purchase_items").insert(
      lines.map((l) => ({
        purchase_id: purchase.id,
        product_id: l.product.id,
        unit_price: l.product.price,
        quantity: l.item.quantity,
      })),
    );

    if (itemsError) {
      setError(itemsError.message);
      setSubmitting(false);
      return;
    }

    clearCart();
    router.push(`/dashboard/purchases/${purchase.id}`);
  }

  if (lines !== null && lines.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-extrabold">Your cart is empty</h1>
        <Link href="/marketplace" className="mt-4 inline-block text-sm font-medium text-brand-blue-400 hover:underline">
          Browse products →
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-extrabold">Checkout</h1>

      <div className="card-surface mt-6 space-y-2 rounded-xl p-5">
        {lines?.map((l) => (
          <div key={l.product.id} className="flex justify-between text-sm">
            <span>{l.product.name} × {l.item.quantity}</span>
            <span>GH₵{(l.product.price * l.item.quantity).toFixed(2)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t border-white/10 pt-2 font-semibold">
          <span>Total</span>
          <span className="text-brand-gold-400">GH₵{total.toFixed(2)}</span>
        </div>
      </div>

      <div className="card-surface mt-6 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-white/70">How to pay</h2>
        <p className="mt-2 text-sm text-white/70">
          Send <strong className="text-white">GH₵{total.toFixed(2)}</strong> via Mobile Money to{" "}
          <strong className="text-white">{MANUAL_PAYMENT_INSTRUCTIONS.momoNumber}</strong> ({MANUAL_PAYMENT_INSTRUCTIONS.momoName}).
        </p>
        <p className="mt-2 text-xs text-white/50">{MANUAL_PAYMENT_INSTRUCTIONS.note}</p>
      </div>

      <form onSubmit={handleSubmit} className="card-surface mt-6 space-y-4 rounded-xl p-5">
        <div>
          <label htmlFor="reference" className="text-sm font-medium text-white/80">
            Mobile Money transaction ID (optional, but speeds up confirmation)
          </label>
          <input
            id="reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            maxLength={200}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !lines || lines.length === 0}
          className="w-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {submitting ? "Submitting…" : "I've Sent Payment — Submit Order"}
        </button>
        <p className="text-center text-xs text-white/40">
          Your order is marked &quot;awaiting confirmation&quot; until an admin verifies your payment.
        </p>
      </form>
    </div>
  );
}
