import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import type { Product } from "@/lib/products";

export const metadata: Metadata = { title: "Admin — Products" };
export const instant = false;

export default async function AdminProductsPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user || user.role !== "admin") return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: products } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false })
    .returns<Product[]>();

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Products</h1>
        <div className="flex gap-3">
          <Link href="/admin" className="text-sm text-brand-blue-400 hover:underline">← Admin home</Link>
          <Link href="/admin/products/new" className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white">
            + New product
          </Link>
        </div>
      </div>

      <div className="mt-8 space-y-3">
        {(!products || products.length === 0) && <p className="text-sm text-white/50">No products yet.</p>}
        {products?.map((p) => (
          <Link
            key={p.id}
            href={`/admin/products/${p.id}`}
            className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 hover:border-brand-purple-400/40"
          >
            <div>
              <p className="font-semibold">{p.name}</p>
              <p className="text-xs text-white/50">{p.category} · GH₵{p.price}</p>
            </div>
            <span className={`text-xs font-semibold ${p.is_published ? "text-emerald-300" : "text-white/40"}`}>
              {p.is_published ? "Published" : "Draft"}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
