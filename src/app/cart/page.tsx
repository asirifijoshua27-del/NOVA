"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getCart, removeFromCart, setQuantity, type CartItem } from "@/lib/cart";
import type { Product } from "@/lib/products";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";

type Line = { item: CartItem; product: Product };

export default function CartPage() {
  const [lines, setLines] = useState<Line[] | null>(null);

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

  useEffect(() => {
    load();
    const handler = () => load();
    window.addEventListener("cart-updated", handler);
    return () => window.removeEventListener("cart-updated", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const total = (lines ?? []).reduce((sum, l) => sum + l.product.price * l.item.quantity, 0);

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-extrabold">Your cart</h1>

      {lines === null ? (
        <p className="mt-6 text-sm text-white/50">Loading…</p>
      ) : lines.length === 0 ? (
        <div className="mt-6">
          <p className="text-sm text-white/60">Your cart is empty.</p>
          <Link href="/marketplace" className="mt-4 inline-block text-sm font-medium text-brand-blue-400 hover:underline">
            Browse products →
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 space-y-3">
            {lines.map(({ item, product }) => (
              <div key={product.id} className="card-surface flex flex-wrap items-center justify-between gap-4 rounded-xl p-4">
                <div>
                  <p className="font-semibold">{product.name}</p>
                  <p className="text-xs text-white/50">GH₵{product.price} each</p>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) => setQuantity(product.id, Number(e.target.value))}
                    className="w-16 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-sm outline-none focus:border-brand-blue-400"
                  />
                  <button
                    type="button"
                    onClick={() => removeFromCart(product.id)}
                    className="text-sm text-red-400 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="card-surface mt-6 flex items-center justify-between rounded-xl p-4">
            <p className="font-semibold">Total</p>
            <p className="text-xl font-bold text-brand-gold-400">GH₵{total.toFixed(2)}</p>
          </div>

          <Link
            href="/checkout"
            className="mt-6 block rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-center text-sm font-semibold text-white"
          >
            Proceed to Checkout
          </Link>
        </>
      )}
    </div>
  );
}
