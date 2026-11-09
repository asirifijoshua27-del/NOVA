import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { isAiConfigured } from "@/lib/ai";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import ProductForm from "@/components/ProductForm";

export const metadata: Metadata = { title: "New Product" };
export const instant = false;

export default async function NewProductPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user || user.role !== "admin") return <SupabaseSetupNotice />;

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <Link href="/admin/products" className="text-sm text-brand-blue-400 hover:underline">← Products</Link>
      <h1 className="mt-4 text-3xl font-extrabold">New product</h1>
      <div className="mt-6">
        <ProductForm aiEnabled={isAiConfigured()} />
      </div>
    </div>
  );
}
