"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type DisplayProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  price: number;
  previewUrl: string | null;
};

export default function MarketplaceGrid({ products }: { products: DisplayProduct[] }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ["all", ...Array.from(set).sort()];
  }, [products]);

  const filtered = products.filter((p) => {
    const matchesCategory = category === "all" || p.category === category;
    const matchesSearch =
      search.trim() === "" ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products…"
          className="flex-1 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-brand-blue-400"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-brand-blue-400"
        >
          {categories.map((c) => (
            <option key={c} value={c}>{c === "all" ? "All categories" : c}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="mt-10 text-sm text-white/50">No products match your search.</p>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <Link
              key={p.id}
              href={`/marketplace/${p.slug}`}
              className="card-surface group overflow-hidden rounded-2xl hover:border-brand-purple-400/40"
            >
              <div className="flex aspect-[4/3] items-center justify-center bg-white/5">
                {p.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.previewUrl} alt={p.name} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-4xl">📄</span>
                )}
              </div>
              <div className="p-4">
                <p className="text-xs text-white/50">{p.category}</p>
                <p className="mt-1 font-semibold">{p.name}</p>
                <p className="mt-2 text-sm font-bold text-brand-gold-400">GH₵{p.price}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
