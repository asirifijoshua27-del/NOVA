"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addToCart } from "@/lib/cart";

export default function AddToCartButton({ productId }: { productId: string }) {
  const router = useRouter();
  const [added, setAdded] = useState(false);

  function handleAdd() {
    addToCart(productId);
    setAdded(true);
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <button
        type="button"
        onClick={handleAdd}
        className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white"
      >
        {added ? "Added ✓" : "Add to Cart"}
      </button>
      {added && (
        <button
          type="button"
          onClick={() => router.push("/cart")}
          className="text-sm font-medium text-brand-blue-400 hover:underline"
        >
          Go to cart →
        </button>
      )}
    </div>
  );
}
