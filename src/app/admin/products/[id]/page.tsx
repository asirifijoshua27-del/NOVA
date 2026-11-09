import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { isAiConfigured } from "@/lib/ai";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import ProductForm from "@/components/ProductForm";
import type { Product } from "@/lib/products";
import DeleteProductButton from "./DeleteProductButton";

export const metadata: Metadata = { title: "Edit Product" };
export const instant = false;

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user || user.role !== "admin") return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();
  const { data: product } = await supabase.from("products").select("*").eq("id", id).single<Product>();
  if (!product) return notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="flex items-center justify-between">
        <Link href="/admin/products" className="text-sm text-brand-blue-400 hover:underline">← Products</Link>
        <DeleteProductButton productId={product.id} />
      </div>
      <h1 className="mt-4 text-3xl font-extrabold">Edit product</h1>
      <div className="mt-6">
        <ProductForm product={product} aiEnabled={isAiConfigured()} />
      </div>
    </div>
  );
}
